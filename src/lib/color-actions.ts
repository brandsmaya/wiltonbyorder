"use server";

import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { normalizeHex } from "@/lib/color-utils";
import { connectDB } from "@/lib/db";
import { countDesignsUsingColor } from "@/lib/designs";
import { Color } from "@/models/Color";
import { ColorCategory } from "@/models/ColorCategory";

export type SaveState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"hex" | "name" | "code" | "categories", string>>;
};

const isDuplicateKey = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

const SERVER_ERROR: SaveState = {
  status: "error",
  message: "Something went wrong while saving. Please try again.",
};

/* ------------------------------------------------------------------ */
/* Color categories                                                    */
/* ------------------------------------------------------------------ */

export async function saveColorCategory(
  id: string | null,
  _prev: SaveState,
  formData: FormData
): Promise<SaveState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const hex = normalizeHex(String(formData.get("hex") ?? ""));
  const active = id ? formData.get("active") === "on" : true;

  const fieldErrors: SaveState["fieldErrors"] = {};
  if (!hex) fieldErrors.hex = "Enter a hex colour code, like #FF0000.";
  if (!name) fieldErrors.name = "Enter a name.";
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors };

  try {
    await connectDB();
    const data = { name, nameKey: name.toLowerCase(), hex: hex!, active };
    if (id) {
      if (!isValidObjectId(id)) return { status: "error", message: "This category no longer exists." };
      const updated = await ColorCategory.findByIdAndUpdate(id, data, { runValidators: true });
      if (!updated) return { status: "error", message: "This category no longer exists." };
    } else {
      await ColorCategory.create(data);
    }
  } catch (err) {
    if (isDuplicateKey(err)) {
      return { status: "error", fieldErrors: { name: `A category called “${name}” already exists.` } };
    }
    console.error("saveColorCategory failed", err);
    return SERVER_ERROR;
  }

  revalidatePath("/color-category");
  revalidatePath("/company-colors", "layout");
  redirect("/color-category");
}

export async function deleteColorCategory(id: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isValidObjectId(id)) return { ok: false, message: "This category no longer exists." };
  try {
    await connectDB();
    await ColorCategory.findByIdAndDelete(id);
    // Take the deleted category off any colours that used it.
    await Color.updateMany({ categories: id }, { $pull: { categories: id } });
  } catch (err) {
    console.error("deleteColorCategory failed", err);
    return { ok: false, message: "Couldn't delete the category. Please try again." };
  }
  revalidatePath("/color-category");
  revalidatePath("/company-colors", "layout");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Company colours                                                     */
/* ------------------------------------------------------------------ */

/** Only our own colour list pages (keeps search, filter and page). */
function colorsReturnUrl(value: FormDataEntryValue | null) {
  const url = typeof value === "string" ? value : "";
  return /^\/company-colors(\?[^\s]*)?$/.test(url) ? url : "/company-colors";
}

export async function saveColor(
  id: string | null,
  _prev: SaveState,
  formData: FormData
): Promise<SaveState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const hex = normalizeHex(String(formData.get("hex") ?? ""));
  const code = String(formData.get("code") ?? "").trim().replace(/\s+/g, " ").toUpperCase();
  const categories = formData
    .getAll("categories")
    .map(String)
    .filter((c) => isValidObjectId(c));
  const active = id ? formData.get("active") === "on" : true;

  const fieldErrors: SaveState["fieldErrors"] = {};
  if (!hex) fieldErrors.hex = "Enter a hex colour code, like #C47E5A.";
  if (!name) fieldErrors.name = "Enter a name.";
  if (!code) fieldErrors.code = "Enter the Pantone code, like 16-1325 TCX.";
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors };

  try {
    await connectDB();
    const known = await ColorCategory.countDocuments({ _id: { $in: categories } });
    if (known !== categories.length) {
      return {
        status: "error",
        fieldErrors: { categories: "One of the selected categories was deleted. Please check the list." },
      };
    }

    const data = { name, hex: hex!, code, categories, active };
    if (id) {
      if (!isValidObjectId(id)) return { status: "error", message: "This colour no longer exists." };
      const updated = await Color.findByIdAndUpdate(id, data, { runValidators: true });
      if (!updated) return { status: "error", message: "This colour no longer exists." };
    } else {
      await Color.create(data);
    }
  } catch (err) {
    if (isDuplicateKey(err)) {
      return { status: "error", fieldErrors: { code: `A colour with code “${code}” already exists.` } };
    }
    console.error("saveColor failed", err);
    return SERVER_ERROR;
  }

  revalidatePath("/company-colors", "layout");
  redirect(colorsReturnUrl(formData.get("returnTo")));
}

export async function deleteColor(id: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isValidObjectId(id)) return { ok: false, message: "This colour no longer exists." };
  try {
    await connectDB();
    const inUse = await countDesignsUsingColor(id);
    if (inUse) {
      return {
        ok: false,
        message: `${inUse} design${inUse === 1 ? " uses" : "s use"} this colour, so it can't be deleted. Set it to Inactive to hide it from new designs instead.`,
      };
    }
    await Color.findByIdAndDelete(id);
  } catch (err) {
    console.error("deleteColor failed", err);
    return { ok: false, message: "Couldn't delete the colour. Please try again." };
  }
  revalidatePath("/company-colors", "layout");
  return { ok: true };
}
