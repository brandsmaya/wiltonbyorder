import "server-only";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { Color } from "@/models/Color";
import { ColorCategory } from "@/models/ColorCategory";

export type ColorCategoryItem = {
  id: string;
  name: string;
  hex: string;
  active: boolean;
};

export type ColorItem = {
  id: string;
  name: string;
  hex: string;
  code: string;
  categoryIds: string[];
  active: boolean;
};

type CategoryLean = { _id: unknown; name: string; hex: string; active?: boolean | null };
type ColorLean = {
  _id: unknown;
  name: string;
  hex: string;
  code: string;
  categories?: unknown[];
  active?: boolean | null;
};

const toCategory = (c: CategoryLean): ColorCategoryItem => ({
  id: String(c._id),
  name: c.name,
  hex: c.hex,
  active: c.active !== false,
});

const toColor = (c: ColorLean): ColorItem => ({
  id: String(c._id),
  name: c.name,
  hex: c.hex,
  code: c.code,
  categoryIds: (c.categories ?? []).map(String),
  active: c.active !== false,
});

export async function listColorCategories(): Promise<ColorCategoryItem[]> {
  await connectDB();
  const rows = await ColorCategory.find().sort({ createdAt: 1 }).lean<CategoryLean[]>();
  return rows.map(toCategory);
}

export async function getColorCategory(id: string): Promise<ColorCategoryItem | null> {
  if (!isValidObjectId(id)) return null;
  await connectDB();
  const row = await ColorCategory.findById(id).lean<CategoryLean>();
  return row ? toCategory(row) : null;
}

export async function listColors({
  page = 1,
  pageSize = 40,
}: { page?: number; pageSize?: number } = {}) {
  await connectDB();
  const total = await Color.countDocuments();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const rows = await Color.find()
    .sort({ name: 1, code: 1 })
    .collation({ locale: "en", strength: 2 })
    .skip((current - 1) * pageSize)
    .limit(pageSize)
    .lean<ColorLean[]>();
  return { colors: rows.map(toColor), total, page: current, pageCount };
}

export async function getColor(id: string): Promise<ColorItem | null> {
  if (!isValidObjectId(id)) return null;
  await connectDB();
  const row = await Color.findById(id).lean<ColorLean>();
  return row ? toColor(row) : null;
}

/** Every active company colour, for the colour picker on New Design. */
export async function listActiveColors(): Promise<ColorItem[]> {
  await connectDB();
  const rows = await Color.find({ active: { $ne: false } })
    .sort({ name: 1, code: 1 })
    .collation({ locale: "en", strength: 2 })
    .lean<ColorLean[]>();
  return rows.map(toColor);
}

/** Specific colours by id, including inactive ones (a saved design may still use them). */
export async function getColorsByIds(ids: string[]): Promise<ColorItem[]> {
  const valid = ids.filter((id) => isValidObjectId(id));
  if (!valid.length) return [];
  await connectDB();
  const rows = await Color.find({ _id: { $in: valid } }).lean<ColorLean[]>();
  return rows.map(toColor);
}
