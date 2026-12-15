import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import CategoryForm from "../CategoryForm";

export const metadata: Metadata = { title: "Add Color Category · Wilton Weavers" };

export default async function NewColorCategoryPage() {
  await requireAdmin();
  return <CategoryForm />;
}
