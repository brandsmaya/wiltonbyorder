import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getColorCategory } from "@/lib/colors-data";
import CategoryForm from "../../CategoryForm";

export const metadata: Metadata = { title: "Edit Color Category · Wilton Weavers" };

export default async function EditColorCategoryPage({
  params,
}: PageProps<"/color-category/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const category = await getColorCategory(id);
  if (!category) notFound();
  return <CategoryForm category={category} />;
}
