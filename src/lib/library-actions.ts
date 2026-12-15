"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { countDesignsInLibrary } from "@/lib/designs";
import { slugify } from "@/lib/slug";
import { Library } from "@/models/Library";
import { User } from "@/models/User";

export type LibrarySaveState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"name", string>>;
};

export async function saveLibrary(
  id: string | null,
  _prev: LibrarySaveState,
  formData: FormData
): Promise<LibrarySaveState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const active = formData.get("active") === "on";
  const slug = slugify(name);

  if (!name) return { status: "error", fieldErrors: { name: "Enter a name." } };
  if (!slug) return { status: "error", fieldErrors: { name: "Use at least one letter or number." } };

  try {
    await connectDB();
    const data = { name, nameKey: name.toLowerCase(), slug, active };
    if (id) {
      if (!isValidObjectId(id)) return { status: "error", message: "This library no longer exists." };
      const updated = await Library.findByIdAndUpdate(id, data, { runValidators: true });
      if (!updated) return { status: "error", message: "This library no longer exists." };
    } else {
      await Library.create(data);
    }
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) {
      return { status: "error", fieldErrors: { name: `A library called “${name}” already exists.` } };
    }
    console.error("saveLibrary failed", err);
    return { status: "error", message: "Something went wrong while saving. Please try again." };
  }

  revalidatePath("/library", "layout");
  revalidatePath("/collection");
  redirect("/library");
}

export async function deleteLibrary(id: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isValidObjectId(id)) return { ok: false, message: "This library no longer exists." };
  try {
    await connectDB();
    const inUse = await countDesignsInLibrary(id);
    if (inUse) {
      return {
        ok: false,
        message: `This library has ${inUse} design${inUse === 1 ? "" : "s"}. Move them to another library, or set the library to Inactive instead.`,
      };
    }
    await Library.findByIdAndDelete(id);
    // Take the library off any account that had access to it.
    await User.updateMany({ libraries: id }, { $pull: { libraries: id } });
  } catch (err) {
    console.error("deleteLibrary failed", err);
    return { ok: false, message: "Couldn't delete the library. Please try again." };
  }
  revalidatePath("/library", "layout");
  revalidatePath("/collection");
  revalidatePath("/accounts", "layout");
  return { ok: true };
}

/** Adds a library straight from the New Design form, without leaving the page. */
export async function quickAddLibrary(
  rawName: string
): Promise<{ ok: true; library: { id: string; name: string; slug: string } } | { ok: false; message: string }> {
  await requireAdmin();
  const name = String(rawName ?? "").trim().replace(/\s+/g, " ");
  const slug = slugify(name);
  if (!name) return { ok: false, message: "Enter a name." };
  if (!slug) return { ok: false, message: "Use at least one letter or number." };
  try {
    await connectDB();
    const doc = await Library.create({ name, nameKey: name.toLowerCase(), slug, active: true });
    revalidatePath("/library", "layout");
    revalidatePath("/collection");
    return { ok: true, library: { id: String(doc._id), name, slug } };
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      return { ok: false, message: `A library called “${name}” already exists.` };
    }
    console.error("quickAddLibrary failed", err);
    return { ok: false, message: "Couldn't add the library. Please try again." };
  }
}
