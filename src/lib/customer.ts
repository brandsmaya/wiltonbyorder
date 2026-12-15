import "server-only";
import mongoose from "mongoose";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import type { LibraryItem } from "@/lib/libraries-data";
import { Design } from "@/models/Design";
import { Library } from "@/models/Library";
import { User } from "@/models/User";
import { UserDesign } from "@/models/UserDesign";
import { SampleRequest } from "@/models/SampleRequest";

export type Customer = {
  id: string;
  name: string;
  email: string;
  /** Libraries the account may see: assigned by an admin and still active. */
  libraries: LibraryItem[];
  /** Changes when the logo changes; null when there is no logo. */
  logoVersion: number | null;
  logoWidth?: number;
  logoHeight?: number;
};

type UserLean = {
  _id: unknown;
  name?: string | null;
  email: string;
  role: string;
  active?: boolean | null;
  libraries?: unknown[];
  logo?: { width: number; height: number; updatedAt: Date } | null;
};

/** Loads a customer account from the database (null if gone, inactive or not a customer). */
export async function loadCustomer(userId: string): Promise<Customer | null> {
  if (!mongoose.isValidObjectId(userId)) return null;
  await connectDB();
  const u = await User.findById(userId)
    .select({ name: 1, email: 1, role: 1, active: 1, libraries: 1, "logo.width": 1, "logo.height": 1, "logo.updatedAt": 1 })
    .lean<UserLean>();
  if (!u || u.role !== "customer" || u.active === false) return null;

  const libs = await Library.find({ _id: { $in: u.libraries ?? [] }, active: true })
    .sort({ createdAt: -1, _id: -1 })
    .lean<{ _id: unknown; name: string; slug: string }[]>();

  return {
    id: String(u._id),
    name: u.name || u.email,
    email: u.email,
    libraries: libs.map((l) => ({ id: String(l._id), name: l.name, slug: l.slug, active: true })),
    logoVersion: u.logo?.updatedAt ? u.logo.updatedAt.getTime() : null,
    logoWidth: u.logo?.width,
    logoHeight: u.logo?.height,
  };
}

/** The signed-in customer for this request, or null. Cached per request. */
export const currentCustomer = cache(async (): Promise<Customer | null> => {
  const session = await getSession();
  if (!session || session.role !== "customer") return null;
  return loadCustomer(session.userId);
});

/**
 * Use in customer pages. Admins go to their own Collection; a deactivated or
 * deleted account is signed out straight away, even with a valid cookie.
 * Cached per request, so the header and the page share one lookup.
 */
export const requireCustomer = cache(async (): Promise<Customer> => {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "admin") redirect("/collection");
  const customer = await currentCustomer();
  if (!customer) redirect("/api/session/end");
  return customer;
});

/** For API routes: the signed-in, active customer, or null. */
export async function customerFromSession() {
  const session = await getSession();
  if (!session || session.role !== "customer") return null;
  return loadCustomer(session.userId);
}

/** Can this customer see a collection design? It must be active and in one of their libraries. */
export function customerCanSeeDesign(customer: Customer, design: { libraryIds: string[] }) {
  const allowed = new Set(customer.libraries.map((l) => l.id));
  return design.libraryIds.some((id) => allowed.has(id));
}

/** Can this customer download a stored file? Only files of designs they can see, or their own. */
export async function customerCanReadFile(customer: Customer, fileId: mongoose.Types.ObjectId) {
  await connectDB();
  const usesFile = { $or: [{ originalFileId: fileId }, { renderFileId: fileId }] };
  const [inCollection, own] = await Promise.all([
    customer.libraries.length
      ? Design.exists({ ...usesFile, active: { $ne: false }, libraries: { $in: customer.libraries.map((l) => l.id) } })
      : null,
    UserDesign.exists({ ...usesFile, owner: customer.id }),
  ]);
  if (inCollection || own) return true;
  // The picture of a sample they ordered, kept even if the design changed since.
  return !!(await SampleRequest.exists({ renderFileId: fileId, customer: customer.id }));
}
