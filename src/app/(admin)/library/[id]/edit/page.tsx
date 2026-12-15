import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getLibrary } from "@/lib/libraries-data";
import LibraryForm from "../../LibraryForm";

export const metadata: Metadata = { title: "Edit Library · Wilton Weavers" };

export default async function EditLibraryPage({ params }: PageProps<"/library/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const library = await getLibrary(id);
  if (!library) notFound();
  return <LibraryForm library={library} />;
}
