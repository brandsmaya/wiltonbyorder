import "server-only";
import { isValidObjectId } from "mongoose";
import { connectDB } from "@/lib/db";
import { Library } from "@/models/Library";

export type LibraryItem = {
  id: string;
  name: string;
  slug: string;
  active: boolean;
};

type LibraryLean = { _id: unknown; name: string; slug: string; active?: boolean | null };

const toLibrary = (l: LibraryLean): LibraryItem => ({
  id: String(l._id),
  name: l.name,
  slug: l.slug,
  active: l.active !== false,
});

export async function listLibraries({ activeOnly = false } = {}): Promise<LibraryItem[]> {
  await connectDB();
  const rows = await Library.find(activeOnly ? { active: true } : {})
    .sort({ createdAt: -1, _id: -1 })
    .lean<LibraryLean[]>();
  return rows.map(toLibrary);
}

export async function getLibrary(id: string): Promise<LibraryItem | null> {
  if (!isValidObjectId(id)) return null;
  await connectDB();
  const row = await Library.findById(id).lean<LibraryLean>();
  return row ? toLibrary(row) : null;
}
