"use server";

import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { INVITE_TTL_MS, createPasswordLink } from "@/lib/password-links";
import { deleteUserDesigns } from "@/lib/user-design-save";
import { Library } from "@/models/Library";
import { User } from "@/models/User";

export type AccountSaveState = {
  status: "idle" | "error" | "created";
  message?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "libraries", string>>;
  /** After creating: the link the new user opens to set their password. */
  link?: string;
  accountId?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveAccount(
  id: string | null,
  _prev: AccountSaveState,
  formData: FormData
): Promise<AccountSaveState> {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const active = formData.get("active") === "on";
  const libraries = [...new Set(formData.getAll("libraries").map(String))].filter((l) => mongoose.isValidObjectId(l));

  const fieldErrors: AccountSaveState["fieldErrors"] = {};
  if (!name) fieldErrors.name = "Enter a name.";
  if (!email) fieldErrors.email = "Enter an email address.";
  else if (!EMAIL_RE.test(email)) fieldErrors.email = "Enter a valid email address, e.g. name@company.com.";
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors };

  let created: { id: string; link: string } | null = null;
  try {
    await connectDB();
    if (libraries.length && (await Library.countDocuments({ _id: { $in: libraries } })) !== libraries.length) {
      return { status: "error", fieldErrors: { libraries: "One of the chosen libraries was deleted. Please choose again." } };
    }

    if (id) {
      if (!mongoose.isValidObjectId(id)) return { status: "error", message: "This account no longer exists." };
      const updated = await User.findOneAndUpdate(
        { _id: id, role: "customer" },
        { name, email, active, libraries },
        { runValidators: true }
      );
      if (!updated) return { status: "error", message: "This account no longer exists." };
    } else {
      // Nobody knows this password; the user sets their own with the link.
      const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);
      const user = await User.create({ name, email, active, libraries, role: "customer", passwordHash });
      created = { id: String(user._id), link: await createPasswordLink(user._id, INVITE_TTL_MS) };
    }
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      return { status: "error", fieldErrors: { email: `An account with ${email} already exists.` } };
    }
    console.error("saveAccount failed", err);
    return { status: "error", message: "Something went wrong while saving. Please try again." };
  }

  revalidatePath("/accounts", "layout");
  if (created) return { status: "created", link: created.link, accountId: created.id };
  redirect("/accounts");
}

/** Makes a new set-password link for an account (Reset Password). */
export async function resetAccountPassword(id: string): Promise<{ ok: true; link: string } | { ok: false; message: string }> {
  await requireAdmin();
  if (!mongoose.isValidObjectId(id)) return { ok: false, message: "This account no longer exists." };
  try {
    await connectDB();
    const user = await User.findOne({ _id: id, role: "customer" }).select({ _id: 1 });
    if (!user) return { ok: false, message: "This account no longer exists." };
    return { ok: true, link: await createPasswordLink(user._id, INVITE_TTL_MS) };
  } catch (err) {
    console.error("resetAccountPassword failed", err);
    return { ok: false, message: "Couldn't create a reset link. Please try again." };
  }
}

export async function deleteAccount(id: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!mongoose.isValidObjectId(id)) return { ok: false, message: "This account no longer exists." };
  try {
    await connectDB();
    const res = await User.deleteOne({ _id: id, role: "customer" });
    // Their saved designs (My Library) go with the account.
    if (res.deletedCount) await deleteUserDesigns({ ownerId: id });
  } catch (err) {
    console.error("deleteAccount failed", err);
    return { ok: false, message: "Couldn't delete the account. Please try again." };
  }
  revalidatePath("/accounts", "layout");
  return { ok: true };
}

/** Delete Account on the edit screen: deletes, then goes back to the list. */
export async function deleteAccountAndReturn(id: string): Promise<{ ok: boolean; message?: string }> {
  const res = await deleteAccount(id);
  if (res.ok) redirect("/accounts");
  return res;
}
