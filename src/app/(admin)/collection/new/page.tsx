import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listActiveColors, listColorCategories } from "@/lib/colors-data";
import { listLibraries } from "@/lib/libraries-data";
import NewDesignWizard from "./NewDesignWizard";

export const metadata: Metadata = { title: "New Design · Wilton Weavers" };

export default async function NewDesignPage() {
  await requireAdmin();

  const [colors, categories, libraries] = await Promise.all([
    listActiveColors(),
    listColorCategories(),
    listLibraries({ activeOnly: true }),
  ]);

  return (
    <NewDesignWizard
      colors={colors.map(({ id, name, hex, code, categoryIds }) => ({ id, name, hex, code, categoryIds }))}
      categories={categories.filter((c) => c.active).map(({ id, name, hex }) => ({ id, name, hex }))}
      libraries={libraries.map(({ id, name, slug }) => ({ id, name, slug }))}
    />
  );
}
