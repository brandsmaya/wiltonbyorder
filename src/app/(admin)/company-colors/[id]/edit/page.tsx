import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getColor, listColorCategories } from "@/lib/colors-data";
import ColorForm from "../../ColorForm";

export const metadata: Metadata = { title: "Edit Color · Wilton Weavers" };

export default async function EditColorPage({ params, searchParams }: PageProps<"/company-colors/[id]/edit">) {
  await requireAdmin();
  const [{ id }, { back }] = await Promise.all([params, searchParams]);
  const [color, categories] = await Promise.all([getColor(id), listColorCategories()]);
  if (!color) notFound();
  // Only return to our own colour list (with its search), never anywhere else.
  const returnTo = typeof back === "string" && /^\/company-colors(\?[^\s]*)?$/.test(back) ? back : "/company-colors";
  return <ColorForm color={color} categories={categories} returnTo={returnTo} />;
}
