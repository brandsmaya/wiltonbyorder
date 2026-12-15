"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { customerFromSession } from "@/lib/customer";
import { LOGO_MAX_BYTES, LOGO_MAX_HEIGHT, LOGO_MAX_WIDTH, pngSize } from "@/lib/logo";
import { SESSION_COOKIE, SESSION_MAX_AGE, encryptSession } from "@/lib/session";
import { User } from "@/models/User";

export type MyAccountState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<Record<"name" | "email" | "logo" | "password" | "confirm", string>>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** My Account → Account Details: name, email and logo. */
export async function updateMyAccount(_prev: MyAccountState, formData: FormData): Promise<MyAccountState> {
  const customer = await customerFromSession();
  if (!customer) return { status: "error", message: "Please sign in again." };

  const name = String(formData.get("name") ?? "").trim().replace(/\s+/g, " ");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const removeLogo = formData.get("removeLogo") === "1";
  const logo = formData.get("logo");

  const fieldErrors: MyAccountState["fieldErrors"] = {};
  if (!name) fieldErrors.name = "Enter your name.";
  if (!email) fieldErrors.email = "Enter your email address.";
  else if (!EMAIL_RE.test(email)) fieldErrors.email = "Enter a valid email address, e.g. name@company.com.";

  let logoData: { data: Buffer; width: number; height: number; updatedAt: Date } | null = null;
  if (logo instanceof File && logo.size > 0) {
    const bytes = new Uint8Array(await logo.arrayBuffer());
    const size = pngSize(bytes);
    if (logo.size > LOGO_MAX_BYTES) fieldErrors.logo = "The logo file is too large. Use a PNG under 256 KB.";
    else if (!size) fieldErrors.logo = "The logo must be a PNG file.";
    else if (size.width > LOGO_MAX_WIDTH || size.height > LOGO_MAX_HEIGHT || !size.width || !size.height) {
      fieldErrors.logo = `The logo is ${size.width} × ${size.height} px. It can be at most ${LOGO_MAX_WIDTH} × ${LOGO_MAX_HEIGHT} px.`;
    } else {
      logoData = { data: Buffer.from(bytes), ...size, updatedAt: new Date() };
    }
  }
  if (Object.keys(fieldErrors).length) return { status: "error", fieldErrors };

  try {
    const update: Record<string, unknown> = { $set: { name, email, ...(logoData ? { logo: logoData } : {}) } };
    if (removeLogo && !logoData) update.$unset = { logo: 1 };
    await User.updateOne({ _id: customer.id, role: "customer" }, update, { runValidators: true });
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      return { status: "error", fieldErrors: { email: `Another account already uses ${email}.` } };
    }
    console.error("updateMyAccount failed", err);
    return { status: "error", message: "Something went wrong while saving. Please try again." };
  }

  // The session carries the name and email, so issue it again.
  const token = await encryptSession({ userId: customer.id, email, name, role: "customer" });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  revalidatePath("/", "layout");
  return { status: "success", message: "Account details saved." };
}

/** My Account → Password. */
export async function updateMyPassword(_prev: MyAccountState, formData: FormData): Promise<MyAccountState> {
  const customer = await customerFromSession();
  if (!customer) return { status: "error", message: "Please sign in again." };

  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { status: "error", fieldErrors: { password: "Use at least 8 characters." } };
  if (password !== confirm) return { status: "error", fieldErrors: { confirm: "The two passwords don't match." } };

  try {
    await User.updateOne(
      { _id: customer.id, role: "customer" },
      // Any set-password link still out there stops working.
      { $set: { passwordHash: await bcrypt.hash(password, 10) }, $unset: { resetTokenHash: 1, resetTokenExpires: 1 } }
    );
  } catch (err) {
    console.error("updateMyPassword failed", err);
    return { status: "error", message: "Couldn't update your password. Please try again." };
  }
  return { status: "success", message: "Password updated. Use it next time you log in." };
}
