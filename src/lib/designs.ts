import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { Design as DesignModel } from "@/models/Design";
import { UserDesign } from "@/models/UserDesign";

export type Design = {
  id: string;
  name: string;
  /** Design number shown under the tile, e.g. 2119212 */
  number: string;
  /** URL of the recoloured repeat tile. */
  imageUrl: string;
  width?: number;
  height?: number;
};

export type DesignQuery = {
  /** Library id to filter by. */
  libraryId?: string;
  /** Only designs in any of these libraries (a customer's libraries). */
  libraryIds?: string[];
  search?: string;
  page?: number;
  pageSize?: number;
};

export type DesignPage = {
  designs: Design[];
  total: number;
  page: number;
  pageCount: number;
};

type DesignLean = {
  _id: unknown;
  name: string;
  number: string;
  renderFileId: unknown;
  width?: number | null;
  height?: number | null;
};

export const designFileUrl = (fileId: unknown) => `/api/design-files/${String(fileId)}`;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function getDesigns({
  libraryId,
  libraryIds,
  search,
  page = 1,
  pageSize = 12,
}: DesignQuery = {}): Promise<DesignPage> {
  await connectDB();

  const filter: Record<string, unknown> = { active: { $ne: false } };
  if (libraryId && mongoose.isValidObjectId(libraryId)) {
    filter.libraries = new mongoose.Types.ObjectId(libraryId);
  } else if (libraryIds) {
    filter.libraries = { $in: libraryIds.filter((id) => mongoose.isValidObjectId(id)).map((id) => new mongoose.Types.ObjectId(id)) };
  }
  if (search?.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ number: rx }, { name: rx }];
  }

  const total = await DesignModel.countDocuments(filter);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const rows = await DesignModel.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((current - 1) * pageSize)
    .limit(pageSize)
    .select({ name: 1, number: 1, renderFileId: 1, width: 1, height: 1 })
    .lean<DesignLean[]>();

  return {
    designs: rows.map((d) => ({
      id: String(d._id),
      name: d.name,
      number: d.number,
      imageUrl: designFileUrl(d.renderFileId),
      width: d.width ?? undefined,
      height: d.height ?? undefined,
    })),
    total,
    page: current,
    pageCount,
  };
}

/** How many designs are filed under a library (used to block deleting it). */
export async function countDesignsInLibrary(libraryId: string) {
  await connectDB();
  return DesignModel.countDocuments({ libraries: new mongoose.Types.ObjectId(libraryId) });
}

/** How many designs use a company colour, customers' saved designs included (used to block deleting it). */
export async function countDesignsUsingColor(colorId: string) {
  await connectDB();
  const filter = { "colors.color": new mongoose.Types.ObjectId(colorId) };
  const [inCollection, saved] = await Promise.all([DesignModel.countDocuments(filter), UserDesign.countDocuments(filter)]);
  return inCollection + saved;
}

export type DesignDetail = {
  id: string;
  name: string;
  number: string;
  picks: string;
  repeatSize: string;
  libraryIds: string[];
  active: boolean;
  fileType: "svg" | "png";
  originalUrl: string;
  renderUrl: string;
  width?: number;
  height?: number;
  colors: { original: string; colorId: string }[];
};

type DesignDetailLean = DesignLean & {
  picksPerMeter?: number | null;
  repeatSize?: string | null;
  libraries?: unknown[];
  active?: boolean | null;
  fileType: "svg" | "png";
  originalFileId: unknown;
  colors?: { original: string; color: unknown }[];
};

export async function getDesign(id: string): Promise<DesignDetail | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const d = await DesignModel.findById(id).lean<DesignDetailLean>();
  if (!d) return null;
  return {
    id: String(d._id),
    name: d.name,
    number: d.number,
    picks: d.picksPerMeter != null ? String(d.picksPerMeter) : "",
    repeatSize: d.repeatSize ?? "",
    libraryIds: (d.libraries ?? []).map(String),
    active: d.active !== false,
    fileType: d.fileType,
    originalUrl: designFileUrl(d.originalFileId),
    renderUrl: designFileUrl(d.renderFileId),
    width: d.width ?? undefined,
    height: d.height ?? undefined,
    colors: (d.colors ?? []).map((c) => ({ original: c.original, colorId: String(c.color) })),
  };
}
