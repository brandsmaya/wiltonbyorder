import "server-only";
import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { type Customer, customerCanSeeDesign } from "@/lib/customer";
import { connectDB } from "@/lib/db";
import { type DesignFileType, deleteFile, readFileBytes, saveFile } from "@/lib/design-files";
import { buildRender, loadColorInfo, parseColorChoices } from "@/lib/recolor-server";
import { Design } from "@/models/Design";
import { UserDesign } from "@/models/UserDesign";

export type UserDesignField = "name" | "colors";
export type UserSaveResult =
  | { ok: true; id: string }
  | { ok: false; status: number; error?: string; fieldErrors?: Partial<Record<UserDesignField, string>> };

/**
 * fromCollection: "Save to My Library" on a collection design.
 * copy:           "Save as new" on one of the customer's own designs.
 * update:         "Save Changes" on one of the customer's own designs.
 */
export type UserSaveMode =
  | { kind: "fromCollection"; designId: string }
  | { kind: "copy"; userDesignId: string }
  | { kind: "update"; userDesignId: string };

const fail = (status: number, body: Omit<Extract<UserSaveResult, { ok: false }>, "ok" | "status">): UserSaveResult => ({
  ok: false,
  status,
  ...body,
});

type Base = {
  originalFileId: mongoose.Types.ObjectId;
  renderFileId?: mongoose.Types.ObjectId;
  fileType: DesignFileType;
  number?: string;
  sourceNumber?: string;
  sourceDesign?: mongoose.Types.ObjectId;
  picksPerMeter?: number | null;
  repeatSize?: string | null;
  libraries?: mongoose.Types.ObjectId[];
  active?: boolean;
};

export async function saveUserDesign(form: FormData, customer: Customer, mode: UserSaveMode): Promise<UserSaveResult> {
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const { choices: normalized, error: colorError } = parseColorChoices(form);

  const fieldErrors: Partial<Record<UserDesignField, string>> = {};
  if (!name) fieldErrors.name = "Give your design a name.";
  else if (name.length > 120) fieldErrors.name = "Keep the name under 120 characters.";
  if (colorError) fieldErrors.colors = colorError;
  if (Object.keys(fieldErrors).length) return fail(422, { fieldErrors });

  await connectDB();

  // The design this one is made from.
  let base: Base | null = null;
  if (mode.kind === "fromCollection") {
    if (mongoose.isValidObjectId(mode.designId)) {
      base = await Design.findById(mode.designId)
        .select({ originalFileId: 1, fileType: 1, number: 1, picksPerMeter: 1, repeatSize: 1, libraries: 1, active: 1 })
        .lean<Base>();
    }
    if (!base || base.active === false || !customerCanSeeDesign(customer, { libraryIds: (base.libraries ?? []).map(String) })) {
      return fail(404, { error: "This design is no longer available." });
    }
  } else if (mongoose.isValidObjectId(mode.userDesignId)) {
    base = await UserDesign.findOne({ _id: mode.userDesignId, owner: customer.id })
      .select({ originalFileId: 1, renderFileId: 1, fileType: 1, sourceNumber: 1, sourceDesign: 1, picksPerMeter: 1, repeatSize: 1 })
      .lean<Base>();
  }
  if (!base) return fail(404, { error: "This design is no longer in your library." });

  const colorInfo = await loadColorInfo(normalized);
  if (!colorInfo) {
    return fail(422, { fieldErrors: { colors: "One of the chosen colours is no longer available. Please choose again." } });
  }

  const originalBytes = await readFileBytes(base.originalFileId);
  const render = await buildRender(originalBytes, base.fileType, normalized, colorInfo, form);
  if (!render.ok) return fail(render.status, { error: render.error });
  const { bytes: renderBytes, width, height } = render;

  const filename = `${name}.${base.fileType}`;
  const created: mongoose.Types.ObjectId[] = [];
  try {
    const renderId = await saveFile(renderBytes, { filename, fileType: base.fileType, draft: false, uploadedBy: customer.email });
    created.push(renderId);

    let id: string;
    if (mode.kind === "update") {
      const updated = await UserDesign.findOneAndUpdate(
        { _id: mode.userDesignId, owner: customer.id },
        { name, renderFileId: renderId, width, height, colors: normalized },
        { runValidators: true }
      );
      if (!updated) throw Object.assign(new Error("gone"), { gone: true });
      if (base.renderFileId) await deleteFile(base.renderFileId);
      id = mode.userDesignId;
    } else {
      // New designs get their own copy of the original, so they never depend on another design's files.
      const originalId = await saveFile(originalBytes, { filename, fileType: base.fileType, draft: false, uploadedBy: customer.email });
      created.push(originalId);
      const doc = await UserDesign.create({
        owner: customer.id,
        name,
        sourceDesign: mode.kind === "fromCollection" ? mode.designId : base.sourceDesign,
        sourceNumber: mode.kind === "fromCollection" ? base.number : base.sourceNumber,
        picksPerMeter: base.picksPerMeter ?? undefined,
        repeatSize: base.repeatSize ?? undefined,
        fileType: base.fileType,
        originalFileId: originalId,
        renderFileId: renderId,
        width,
        height,
        colors: normalized,
      });
      id = String(doc._id);
    }

    revalidatePath("/my-library", "layout");
    revalidatePath(`/accounts/${customer.id}`, "layout");
    return { ok: true, id };
  } catch (err) {
    for (const f of created) await deleteFile(f);
    if ((err as { gone?: boolean })?.gone) return fail(404, { error: "This design is no longer in your library." });
    console.error("Saving user design failed", err);
    return fail(500, { error: "Something went wrong while saving. Please try again." });
  }
}

/** Deletes saved designs and their files. Pass ownerId alone to delete all of an account's designs. */
export async function deleteUserDesigns(filter: { ownerId: string; id?: string }) {
  if (!mongoose.isValidObjectId(filter.ownerId) || (filter.id && !mongoose.isValidObjectId(filter.id))) return 0;
  await connectDB();
  const query = filter.id ? { _id: filter.id, owner: filter.ownerId } : { owner: filter.ownerId };
  const docs = await UserDesign.find(query)
    .select({ originalFileId: 1, renderFileId: 1 })
    .lean<{ _id: unknown; originalFileId: mongoose.Types.ObjectId; renderFileId: mongoose.Types.ObjectId }[]>();
  if (!docs.length) return 0;
  await UserDesign.deleteMany({ _id: { $in: docs.map((d) => d._id) } });
  for (const d of docs) {
    await deleteFile(d.renderFileId);
    await deleteFile(d.originalFileId);
  }
  revalidatePath("/my-library", "layout");
  revalidatePath(`/accounts/${filter.ownerId}`, "layout");
  return docs.length;
}
