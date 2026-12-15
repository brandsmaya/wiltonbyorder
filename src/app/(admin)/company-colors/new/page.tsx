import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listColorCategories } from "@/lib/colors-data";
import ColorForm from "../ColorForm";

export const metadata: Metadata = { title: "Add Color · Wilton Weavers" };

export default async function NewColorPage() {
  await requireAdmin();
  const categories = await listColorCategories();
  return <ColorForm categories={categories} />;
}
