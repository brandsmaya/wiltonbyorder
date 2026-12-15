import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { designFileUrl } from "@/lib/designs";
import { UserDesign } from "@/models/UserDesign";

export type UserDesignItem = {
  id: string;
  name: string;
  sourceNumber: string;
  imageUrl: string;
  width?: number;
  height?: number;
};

export type UserDesignDetail = UserDesignItem & {
  ownerId: string;
  sourceDesignId: string | null;
  picks: string;
  repeatSize: string;
  fileType: "svg" | "png";
  originalUrl: string;
  colors: { original: string; colorId: string }[];
};

type Lean = {
  _id: unknown;
  owner: unknown;
  name: string;
  sourceDesign?: unknown;
  sourceNumber?: string | null;
  picksPerMeter?: number | null;
  repeatSize?: string | null;
  fileType: "svg" | "png";
  originalFileId: unknown;
  renderFileId: unknown;
  width?: number | null;
  height?: number | null;
  colors?: { original: string; color: unknown }[];
};

const toItem = (d: Lean): UserDesignItem => ({
  id: String(d._id),
  name: d.name,
  sourceNumber: d.sourceNumber ?? "",
  imageUrl: designFileUrl(d.renderFileId),
  width: d.width ?? undefined,
  height: d.height ?? undefined,
});

export async function listUserDesigns(ownerId: string, { page = 1, pageSize = 12 } = {}) {
  if (!mongoose.isValidObjectId(ownerId)) return { designs: [], total: 0, page: 1, pageCount: 1 };
  await connectDB();
  const filter = { owner: new mongoose.Types.ObjectId(ownerId) };
  const total = await UserDesign.countDocuments(filter);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const rows = await UserDesign.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((current - 1) * pageSize)
    .limit(pageSize)
    .select({ name: 1, sourceNumber: 1, renderFileId: 1, width: 1, height: 1 })
    .lean<Lean[]>();
  return { designs: rows.map(toItem), total, page: current, pageCount };
}

export async function countUserDesigns(ownerId: string) {
  if (!mongoose.isValidObjectId(ownerId)) return 0;
  await connectDB();
  return UserDesign.countDocuments({ owner: ownerId });
}

/** One saved design. Pass ownerId to only find it if it belongs to that account. */
export async function getUserDesign(id: string, ownerId?: string): Promise<UserDesignDetail | null> {
  if (!mongoose.isValidObjectId(id) || (ownerId && !mongoose.isValidObjectId(ownerId))) return null;
  await connectDB();
  const d = await UserDesign.findOne(ownerId ? { _id: id, owner: ownerId } : { _id: id }).lean<Lean>();
  if (!d) return null;
  return {
    ...toItem(d),
    ownerId: String(d.owner),
    sourceDesignId: d.sourceDesign ? String(d.sourceDesign) : null,
    picks: d.picksPerMeter != null ? String(d.picksPerMeter) : "",
    repeatSize: d.repeatSize ?? "",
    fileType: d.fileType,
    originalUrl: designFileUrl(d.originalFileId),
    colors: (d.colors ?? []).map((c) => ({ original: c.original, colorId: String(c.color) })),
  };
}
