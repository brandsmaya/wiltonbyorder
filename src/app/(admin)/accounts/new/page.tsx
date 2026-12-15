import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listLibraries } from "@/lib/libraries-data";
import AccountForm from "../AccountForm";

export const metadata: Metadata = { title: "Add Account · Wilton Weavers" };

export default async function NewAccountPage() {
  await requireAdmin();
  const libraries = await listLibraries();
  return <AccountForm libraries={libraries.map(({ id, name, active }) => ({ id, name, active }))} />;
}
