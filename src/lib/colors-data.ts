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
  const rows = await ColorCategory.find().sort({ createdAt: -1, _id: -1 }).lean<CategoryLean[]>();
  return rows.map(toCategory);
}

export async function getColorCategory(id: string): Promise<ColorCategoryItem | null> {
  if (!isValidObjectId(id)) return null;
  await connectDB();
  const row = await ColorCategory.findById(id).lean<CategoryLean>();
  return row ? toCategory(row) : null;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Letters that also match their accented forms, so "creme" finds "Crème". */
const ACCENTS: Record<string, string> = { a: "aàáâäã", e: "eèéêë", i: "iìíîï", o: "oòóôöõ", u: "uùúûü", c: "cç", n: "nñ" };
const accentInsensitive = (s: string) =>
  [...s].map((ch) => (ACCENTS[ch.toLowerCase()] ? `[${ACCENTS[ch.toLowerCase()]}]` : escapeRe(ch))).join("");

/**
 * Search by name or Pantone code. Codes match however they are typed:
 * "11-0617", "110617", "11 0617" or "11-0617 TCX" all find 11-0617 TCX.
 */
function colorSearchFilter(q: string) {
  const text = q.trim().replace(/\s+/g, " ");
  if (!text) return {};
  const digits = text.replace(/tcx/gi, "").replace(/[\s-]/g, "");
  const code = /^\d+$/.test(digits) ? new RegExp(digits.split("").join("-?")) : new RegExp(escapeRe(text), "i");
  return { $or: [{ name: new RegExp(accentInsensitive(text), "i") }, { code }] };
}

export async function listColors({
  page = 1,
  pageSize = 40,
  q = "",
  categoryId = "",
}: { page?: number; pageSize?: number; q?: string; categoryId?: string } = {}) {
  await connectDB();
  const filter = {
    ...colorSearchFilter(q.slice(0, 100)),
    ...(categoryId && isValidObjectId(categoryId) ? { categories: categoryId } : {}),
  };
  const total = await Color.countDocuments(filter);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const rows = await Color.find(filter)
    .sort({ createdAt: -1, _id: -1 })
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
