import "server-only";
import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { connectDB } from "@/lib/db";
import { recolorSvg, svgSize, toHex } from "@/lib/design-colors";
import {
  MAX_FILE_BYTES,
  deleteFile,
  getFileInfo,
  markFileSaved,
  readFileBytes,
  saveFile,
  sniffFileType,
  svgSafetyProblem,
  type DesignFileType,
} from "@/lib/design-files";
import type { SessionPayload } from "@/lib/session";
import { Color } from "@/models/Color";
import { Design } from "@/models/Design";
import { Library } from "@/models/Library";

export type DesignField = "name" | "number" | "picks" | "repeatSize" | "libraries" | "colors";
export type SaveResult =
  | { ok: true; id: string }
  | { ok: false; status: number; error?: string; fieldErrors?: Partial<Record<DesignField, string>> };

/**
 * create: a brand-new design from a draft upload (New Design).
 * update: changes an existing design; a draft upload (Upload New) replaces its file.
 * copy:   "Save as new design" — a new design based on an existing one.
 */
export type SaveMode = { kind: "create" } | { kind: "update"; designId: string } | { kind: "copy"; sourceId: string };

const fail = (status: number, body: Omit<Extract<SaveResult, { ok: false }>, "ok" | "status">): SaveResult => ({
  ok: false,
  status,
  ...body,
});

type ExistingDesign = { _id: mongoose.Types.ObjectId; originalFileId: mongoose.Types.ObjectId; renderFileId: mongoose.Types.ObjectId; fileType: DesignFileType };

export async function saveDesignFromForm(form: FormData, session: SessionPayload, mode: SaveMode): Promise<SaveResult> {
  const text = (k: string) => String(form.get(k) ?? "").trim().replace(/\s+/g, " ");

  const name = text("name");
  const number = text("number");
  const picksRaw = text("picks");
  const repeatSize = text("repeatSize");
  const libraryIds = [...new Set(form.getAll("libraries").map(String))].filter((id) => mongoose.isValidObjectId(id));
  let colors: { original?: unknown; color?: unknown }[] = [];
  try {
    const parsed = JSON.parse(String(form.get("colors") ?? "[]"));
    if (Array.isArray(parsed)) colors = parsed;
  } catch {
    colors = [];
  }

  const fieldErrors: Partial<Record<DesignField, string>> = {};
  if (!name) fieldErrors.name = "Enter the design name.";
  if (!number) fieldErrors.number = "Enter the design number.";
  const picks = picksRaw ? Number(picksRaw) : undefined;
  if (picksRaw && !(Number.isFinite(picks) && picks! > 0)) fieldErrors.picks = "Enter a number, e.g. 320.";
  if (!libraryIds.length) fieldErrors.libraries = "Choose at least one library.";

  const normalized = colors
    .map((c) => ({ original: toHex(String(c?.original ?? "")), color: String(c?.color ?? "") }))
    .filter((c): c is { original: string; color: string } => !!c.original);
  if (!normalized.length) fieldErrors.colors = "No colours were found in this design.";
  else if (normalized.some((c) => !mongoose.isValidObjectId(c.color)))
    fieldErrors.colors = "Match every colour in the design to a company colour.";
  if (Object.keys(fieldErrors).length) return fail(422, { fieldErrors });

  await connectDB();

  // The design being changed or copied.
  let existing: ExistingDesign | null = null;
  if (mode.kind !== "create") {
    const id = mode.kind === "update" ? mode.designId : mode.sourceId;
    if (mongoose.isValidObjectId(id)) {
      existing = await Design.findById(id).select({ originalFileId: 1, renderFileId: 1, fileType: 1 }).lean<ExistingDesign>();
    }
    if (!existing) return fail(404, { error: "This design no longer exists." });
  }

  // Which file the design uses: a fresh upload, or the existing design's file.
  const draftId = text("fileId");
  let originalId: mongoose.Types.ObjectId;
  let fileType: DesignFileType;
  let newOriginal: "draft" | "copied" | null = null;
  if (draftId) {
    const draft = await getFileInfo(draftId);
    if (!draft || !draft.metadata.draft || !draft.metadata.fileType) {
      return fail(410, { error: "The uploaded file has expired. Please upload the design again." });
    }
    originalId = draft.id;
    fileType = draft.metadata.fileType;
    newOriginal = "draft";
  } else if (existing) {
    originalId = existing.originalFileId;
    fileType = existing.fileType;
  } else {
    return fail(410, { error: "The uploaded file has expired. Please upload the design again." });
  }

  // Check the libraries and colours still exist.
  const [libCount, foundColors] = await Promise.all([
    Library.countDocuments({ _id: { $in: libraryIds } }),
    Color.find({ _id: { $in: normalized.map((c) => c.color) } })
      .select({ hex: 1 })
      .lean<{ _id: unknown; hex: string }[]>(),
  ]);
  if (libCount !== libraryIds.length) {
    return fail(422, { fieldErrors: { libraries: "One of the chosen libraries was deleted. Please choose again." } });
  }
  const hexById = new Map(foundColors.map((c) => [String(c._id), c.hex.toUpperCase()]));
  if (normalized.some((c) => !hexById.has(c.color))) {
    return fail(422, { fieldErrors: { colors: "One of the chosen colours was deleted. Please choose again." } });
  }

  // Build the recoloured version shown on the Collection page.
  const originalBytes = await readFileBytes(originalId);
  let renderBytes: Uint8Array;
  let width = Number(form.get("width")) || undefined;
  let height = Number(form.get("height")) || undefined;
  if (fileType === "svg") {
    const svg = new TextDecoder().decode(originalBytes);
    const map = Object.fromEntries(normalized.map((c) => [c.original, hexById.get(c.color)!]));
    renderBytes = new TextEncoder().encode(recolorSvg(svg, map));
    const problem = svgSafetyProblem(new TextDecoder().decode(renderBytes));
    if (problem) return fail(422, { error: problem });
    const size = svgSize(svg);
    if (size) ({ width, height } = size);
  } else {
    // PNGs are recoloured in the browser (it has the pixels already) and sent along.
    const render = form.get("render");
    if (!(render instanceof File) || render.size === 0 || render.size > MAX_FILE_BYTES) {
      return fail(400, { error: "The recoloured preview didn't arrive. Please try again." });
    }
    renderBytes = new Uint8Array(await render.arrayBuffer());
    if (sniffFileType(renderBytes) !== "png") return fail(400, { error: "The recoloured preview isn't a PNG." });
  }

  const created: mongoose.Types.ObjectId[] = [];
  try {
    // A copy gets its own original file, so deleting one design never breaks the other.
    if (mode.kind === "copy" && !newOriginal) {
      originalId = await saveFile(originalBytes, { filename: `${number}.${fileType}`, fileType, draft: false, uploadedBy: session.email });
      created.push(originalId);
      newOriginal = "copied";
    }
    const renderId = await saveFile(renderBytes, { filename: `${number}.${fileType}`, fileType, draft: false, uploadedBy: session.email });
    created.push(renderId);

    const data = {
      name,
      number,
      numberKey: number.toLowerCase(),
      picksPerMeter: picks ?? null,
      repeatSize: repeatSize || null,
      libraries: libraryIds,
      fileType,
      originalFileId: originalId,
      renderFileId: renderId,
      width,
      height,
      colors: normalized,
    };

    let id: string;
    if (mode.kind === "update") {
      const updated = await Design.findByIdAndUpdate(mode.designId, data, { runValidators: true });
      if (!updated) throw Object.assign(new Error("gone"), { gone: true });
      id = mode.designId;
    } else {
      const doc = await Design.create({ ...data, createdBy: session.email });
      id = String(doc._id);
    }
    if (newOriginal === "draft") await markFileSaved(originalId);

    // Files the design no longer uses.
    if (mode.kind === "update" && existing) {
      await deleteFile(existing.renderFileId);
      if (newOriginal) await deleteFile(existing.originalFileId);
    }

    revalidatePath("/collection", "layout");
    return { ok: true, id };
  } catch (err) {
    for (const f of created) await deleteFile(f);
    if ((err as { gone?: boolean })?.gone) return fail(404, { error: "This design no longer exists." });
    if ((err as { code?: number })?.code === 11000) {
      return fail(422, { fieldErrors: { number: `Design number “${number}” is already in the collection.` } });
    }
    console.error("Saving design failed", err);
    return fail(500, { error: "Something went wrong while saving. Please try again." });
  }
}

/** Deletes a design and its files. */
export async function deleteDesign(id: string) {
  if (!mongoose.isValidObjectId(id)) return false;
  await connectDB();
  const doc = await Design.findByIdAndDelete(id).lean<ExistingDesign>();
  if (!doc) return false;
  await deleteFile(doc.renderFileId);
  await deleteFile(doc.originalFileId);
  revalidatePath("/collection", "layout");
  return true;
}
