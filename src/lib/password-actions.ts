"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { hashToken } from "@/lib/password-links";
import { User } from "@/models/User";

export type SetPasswordState = { status: "idle" | "error"; message?: string; expired?: boolean };

const MIN_PASSWORD = 8;

/** /reset-password: sets a new password from a one-time link. */
export async function setPasswordFromLink(_prev: SetPasswordState, formData: FormData): Promise<SetPasswordState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!/^[a-f0-9]{64}$/.test(token)) {
    return { status: "error", expired: true, message: "This link isn't valid. Ask for a new one." };
  }
  if (password.length < MIN_PASSWORD) {
    return { status: "error", message: `Use at least ${MIN_PASSWORD} characters.` };
  }
  if (password !== confirm) {
    return { status: "error", message: "The two passwords don't match." };
  }

  try {
    await connectDB();
    // One step: only a live link works, and it stops working once used.
    const user = await User.findOneAndUpdate(
      { resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() }, active: true },
      {
        $set: { passwordHash: await bcrypt.hash(password, 10) },
        $unset: { resetTokenHash: 1, resetTokenExpires: 1 },
      }
    );
    if (!user) {
      return {
        status: "error",
        expired: true,
        message: "This link has expired or has already been used. Ask for a new one.",
      };
    }
  } catch (err) {
    console.error("setPasswordFromLink failed", err);
    return { status: "error", message: "We couldn't reach the server. Please try again shortly." };
  }

  redirect("/login?password=updated");
}
