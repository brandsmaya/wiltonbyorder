import "server-only";
import crypto from "node:crypto";
import { User } from "@/models/User";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // links an admin hands out
export const FORGOT_TTL_MS = 60 * 60 * 1000; // links from "Forget Password"

export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

/**
 * Creates a one-time link that lets the account set a new password.
 * Only the hash is stored, so a database leak doesn't expose working links.
 * Creating a new link cancels any earlier one.
 */
export async function createPasswordLink(userId: unknown, ttlMs: number) {
  const token = crypto.randomBytes(32).toString("hex");
  await User.updateOne(
    { _id: userId },
    { $set: { resetTokenHash: hashToken(token), resetTokenExpires: new Date(Date.now() + ttlMs) } }
  );
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${base}/reset-password?token=${token}`;
}
