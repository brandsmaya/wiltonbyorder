"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { FORGOT_TTL_MS, createPasswordLink } from "@/lib/password-links";
import { User } from "@/models/User";
import { SESSION_COOKIE, SESSION_MAX_AGE, encryptSession } from "@/lib/session";

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fields?: Record<string, string>;
};

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const identifier = String(formData.get("login") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!identifier || !password) {
    return {
      status: "error",
      message: "Please enter your login and password.",
      fields: { login: identifier },
    };
  }

  let user;
  try {
    await connectDB();
    user = await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    }).select("+passwordHash");
  } catch (err) {
    console.error("Login failed: database error", err);
    return {
      status: "error",
      message: "We couldn't reach the server. Please try again shortly.",
      fields: { login: identifier },
    };
  }

  const ok = user && user.active && (await bcrypt.compare(password, user.passwordHash));
  if (!user || !ok) {
    return {
      status: "error",
      message: "Incorrect login or password.",
      fields: { login: identifier },
    };
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = await encryptSession({
    userId: user._id.toString(),
    email: user.email,
    name: user.name ?? undefined,
    role: user.role,
  });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "error", message: "Please enter a valid email address.", fields: { email } };
  }

  try {
    await connectDB();
    const user = await User.findOne({ email, active: true }).select({ _id: 1 });
    if (user) {
      const link = await createPasswordLink(user._id, FORGOT_TTL_MS);
      // TODO: send this link by email once an email provider is configured.
      if (process.env.NODE_ENV !== "production") {
        console.log(`[dev] Password reset link for ${email}: ${link}`);
      }
    }
  } catch (err) {
    console.error("Password reset request failed", err);
    return {
      status: "error",
      message: "We couldn't reach the server. Please try again shortly.",
      fields: { email },
    };
  }

  // Same response whether or not the account exists, so emails can't be probed.
  return {
    status: "success",
    message: "If an account exists for that email, reset instructions are on their way.",
  };
}
