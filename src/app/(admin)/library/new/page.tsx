import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import LibraryForm from "../LibraryForm";

export const metadata: Metadata = { title: "Add Library · Wilton Weavers" };

export default async function NewLibraryPage() {
  await requireAdmin();
  return <LibraryForm />;
}
