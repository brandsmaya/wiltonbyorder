import "server-only";
import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { type Customer, customerCanSeeDesign } from "@/lib/customer";
import { connectDB } from "@/lib/db";
import { type DesignFileType, deleteFile, readFileBytes, saveFile } from "@/lib/design-files";
import { designFileUrl } from "@/lib/designs";
import { buildRender, loadColorInfo, parseColorChoices } from "@/lib/recolor-server";
import { SAMPLE_SIZES, SAMPLE_STATUSES, type SampleStatus } from "@/lib/sample-sizes";
import { Design } from "@/models/Design";
import { SampleRequest } from "@/models/SampleRequest";
import { UserDesign } from "@/models/UserDesign";

export type SampleResult =
  | { ok: true; id: string }
  | { ok: false; status: number; error?: string; fieldErrors?: Partial<Record<"size" | "colors", string>> };

type Source = {
  originalFileId: mongoose.Types.ObjectId;
  fileType: DesignFileType;
  name: string;
  number?: string;
  sourceNumber?: string;
  picksPerMeter?: number | null;
  repeatSize?: string | null;
  libraries?: mongoose.Types.ObjectId[];
  active?: boolean;
};

/** "Order Sample" → Submit. The form names the design (fromDesign or userDesign), size and colours. */
export async function createSampleRequest(form: FormData, customer: Customer): Promise<SampleResult> {
  const size = String(form.get("size") ?? "");
  const fromDesign = String(form.get("fromDesign") ?? "");
  const userDesign = String(form.get("userDesign") ?? "");

  const fieldErrors: Partial<Record<"size" | "colors", string>> = {};
  if (!SAMPLE_SIZES.some((s) => s.id === size)) fieldErrors.size = "Choose a sample size.";
  const { choices, error: colorError } = parseColorChoices(form);
  if (colorError) fieldErrors.colors = colorError;
  if (Object.keys(fieldErrors).length) return { ok: false, status: 422, fieldErrors };

  await connectDB();
  let source: Source | null = null;
  let kind: "collection" | "library";
  if (fromDesign && mongoose.isValidObjectId(fromDesign)) {
    kind = "collection";
    source = await Design.findById(fromDesign)
      .select({ originalFileId: 1, fileType: 1, name: 1, number: 1, picksPerMeter: 1, repeatSize: 1, libraries: 1, active: 1 })
      .lean<Source>();
    if (source && (source.active === false || !customerCanSeeDesign(customer, { libraryIds: (source.libraries ?? []).map(String) }))) {
      source = null;
    }
  } else if (userDesign && mongoose.isValidObjectId(userDesign)) {
    kind = "library";
    source = await UserDesign.findOne({ _id: userDesign, owner: customer.id })
      .select({ originalFileId: 1, fileType: 1, name: 1, sourceNumber: 1, picksPerMeter: 1, repeatSize: 1 })
      .lean<Source>();
  } else {
    return { ok: false, status: 400, error: "Nothing to order." };
  }
  if (!source) return { ok: false, status: 404, error: "This design is no longer available." };

  const colorInfo = await loadColorInfo(choices);
  if (!colorInfo) {
    return { ok: false, status: 422, fieldErrors: { colors: "One of the chosen colours is no longer available. Please choose again." } };
  }
  const render = await buildRender(await readFileBytes(source.originalFileId), source.fileType, choices, colorInfo, form);
  if (!render.ok) return { ok: false, status: render.status, error: render.error };

  let renderId: mongoose.Types.ObjectId | null = null;
  try {
    renderId = await saveFile(render.bytes, {
      filename: `sample-${source.number ?? source.name}.${source.fileType}`,
      fileType: source.fileType,
      draft: false,
      uploadedBy: customer.email,
    });
    const doc = await SampleRequest.create({
      customer: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      sourceKind: kind,
      sourceDesign: kind === "collection" ? fromDesign : undefined,
      sourceUserDesign: kind === "library" ? userDesign : undefined,
      designName: source.name,
      designNumber: kind === "collection" ? source.number : source.sourceNumber,
      picksPerMeter: source.picksPerMeter ?? undefined,
      repeatSize: source.repeatSize ?? undefined,
      size,
      colors: choices.map((c) => ({ original: c.original, color: c.color, ...colorInfo.get(c.color)! })),
      fileType: source.fileType,
      renderFileId: renderId,
      width: render.width,
      height: render.height,
    });
    revalidatePath("/sample-requests", "layout");
    revalidatePath("/my-library/samples", "layout");
    return { ok: true, id: String(doc._id) };
  } catch (err) {
    if (renderId) await deleteFile(renderId);
    console.error("Creating sample request failed", err);
    return { ok: false, status: 500, error: "Something went wrong while sending your request. Please try again." };
  }
}

/* ---------- Admin ---------- */

export type SampleRequestItem = {
  id: string;
  createdAt: string;
  updatedAt: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  sourceKind: "collection" | "library";
  sourceDesignId: string | null;
  sourceUserDesignId: string | null;
  designName: string;
  designNumber: string;
  picks: string;
  repeatSize: string;
  size: string;
  status: SampleStatus;
  imageUrl: string;
  width?: number;
  height?: number;
  colors: { original: string; name: string; code: string; hex: string }[];
};

type Lean = {
  _id: unknown;
  createdAt: Date;
  updatedAt?: Date;
  customer: unknown;
  customerName: string;
  customerEmail: string;
  sourceKind: "collection" | "library";
  sourceDesign?: unknown;
  sourceUserDesign?: unknown;
  designName: string;
  designNumber?: string | null;
  picksPerMeter?: number | null;
  repeatSize?: string | null;
  size: string;
  status: SampleStatus;
  renderFileId: unknown;
  width?: number | null;
  height?: number | null;
  colors?: { original: string; name: string; code?: string | null; hex: string }[];
};

const toItem = (r: Lean): SampleRequestItem => ({
  id: String(r._id),
  createdAt: r.createdAt.toISOString(),
  updatedAt: (r.updatedAt ?? r.createdAt).toISOString(),
  customerId: String(r.customer),
  customerName: r.customerName,
  customerEmail: r.customerEmail,
  sourceKind: r.sourceKind,
  sourceDesignId: r.sourceDesign ? String(r.sourceDesign) : null,
  sourceUserDesignId: r.sourceUserDesign ? String(r.sourceUserDesign) : null,
  designName: r.designName,
  designNumber: r.designNumber ?? "",
  picks: r.picksPerMeter != null ? String(r.picksPerMeter) : "",
  repeatSize: r.repeatSize ?? "",
  size: r.size,
  status: r.status,
  imageUrl: designFileUrl(r.renderFileId),
  width: r.width ?? undefined,
  height: r.height ?? undefined,
  colors: (r.colors ?? []).map((c) => ({ original: c.original, name: c.name, code: c.code ?? "", hex: c.hex })),
});

/** All requests (admin), or one customer's own when customerId is given. */
export async function listSampleRequests({
  status,
  customerId,
  page = 1,
  pageSize = 20,
}: {
  status?: string;
  customerId?: string;
  page?: number;
  pageSize?: number;
}) {
  await connectDB();
  const known = SAMPLE_STATUSES.find((s) => s.id === status);
  const filter: { status?: SampleStatus; customer?: mongoose.Types.ObjectId } = known ? { status: known.id } : {};
  if (customerId) filter.customer = new mongoose.Types.ObjectId(customerId);
  const total = await SampleRequest.countDocuments(filter);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const rows = await SampleRequest.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((current - 1) * pageSize)
    .limit(pageSize)
    .lean<Lean[]>();
  return { requests: rows.map(toItem), total, page: current, pageCount };
}

export async function countSampleRequestsByStatus(customerId?: string): Promise<Record<string, number>> {
  await connectDB();
  const match = customerId ? [{ $match: { customer: new mongoose.Types.ObjectId(customerId) } }] : [];
  const rows = await SampleRequest.aggregate<{ _id: string; n: number }>([...match, { $group: { _id: "$status", n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [r._id, r.n]));
}

/** One request; with customerId, only if it is that customer's own. */
export async function getSampleRequest(id: string, customerId?: string): Promise<SampleRequestItem | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const r = await SampleRequest.findOne(customerId ? { _id: id, customer: customerId } : { _id: id }).lean<Lean>();
  return r ? toItem(r) : null;
}

/** Where the customer can open the design a request was made from, if they still can. */
export async function sampleSourceHref(r: SampleRequestItem, customer: Customer): Promise<string | null> {
  await connectDB();
  if (r.sourceKind === "collection" && r.sourceDesignId) {
    const d = await Design.findById(r.sourceDesignId).select({ libraries: 1, active: 1 }).lean<{ libraries?: unknown[]; active?: boolean }>();
    const ok = d && d.active !== false && customerCanSeeDesign(customer, { libraryIds: (d.libraries ?? []).map(String) });
    return ok ? `/designs/${r.sourceDesignId}` : null;
  }
  if (r.sourceKind === "library" && r.sourceUserDesignId) {
    const own = await UserDesign.exists({ _id: r.sourceUserDesignId, owner: customer.id });
    return own ? `/my-library/${r.sourceUserDesignId}` : null;
  }
  return null;
}
