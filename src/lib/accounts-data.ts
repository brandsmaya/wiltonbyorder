import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

/** Accounts are the customer users; admins are not listed or edited here. */
export type AccountItem = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  libraryIds: string[];
  lastLoginAt: string | null;
};

type AccountLean = {
  _id: unknown;
  name?: string | null;
  email: string;
  active?: boolean | null;
  libraries?: unknown[];
  lastLoginAt?: Date | null;
};

const toAccount = (u: AccountLean): AccountItem => ({
  id: String(u._id),
  name: u.name || u.email,
  email: u.email,
  active: u.active !== false,
  libraryIds: (u.libraries ?? []).map(String),
  lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
});

export async function listAccounts(): Promise<AccountItem[]> {
  await connectDB();
  const rows = await User.find({ role: "customer" })
    .sort({ name: 1, email: 1 })
    .collation({ locale: "en", strength: 2 })
    .lean<AccountLean[]>();
  return rows.map(toAccount);
}

export async function getAccount(id: string): Promise<AccountItem | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const row = await User.findOne({ _id: id, role: "customer" }).lean<AccountLean>();
  return row ? toAccount(row) : null;
}

