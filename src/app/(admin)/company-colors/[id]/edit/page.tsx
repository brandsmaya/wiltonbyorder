import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getColor, listColorCategories } from "@/lib/colors-data";
import ColorForm from "../../ColorForm";

export const metadata: Metadata = { title: "Edit Color · Wilton Weavers" };

export default async function EditColorPage({ params }: PageProps<"/company-colors/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const [color, categories] = await Promise.all([getColor(id), listColorCategories()]);
  if (!color) notFound();
  return <ColorForm color={color} categories={categories} />;
}
