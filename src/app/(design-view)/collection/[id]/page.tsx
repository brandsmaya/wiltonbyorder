import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getColorsByIds, listActiveColors, listColorCategories } from "@/lib/colors-data";
import { getDesign } from "@/lib/designs";
import { listLibraries } from "@/lib/libraries-data";
import DesignEditor from "./DesignEditor";

export async function generateMetadata({ params }: PageProps<"/collection/[id]">): Promise<Metadata> {
  // The title comes from the database, so it is read per request, never prerendered.
  await connection();
  const design = await getDesign((await params).id);
  return { title: design ? `${design.number} · Wilton Weavers` : "Design · Wilton Weavers" };
}

export default async function DesignPage({ params }: PageProps<"/collection/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const design = await getDesign(id);
  if (!design) notFound();

  const [colors, categories, libraries] = await Promise.all([
    listActiveColors(),
    listColorCategories(),
    listLibraries(),
  ]);

  // Colours the design uses that are now inactive still need their names shown.
  const activeIds = new Set(colors.map((c) => c.id));
  const usedInactive = await getColorsByIds(
    design.colors.map((c) => c.colorId).filter((cid) => !activeIds.has(cid))
  );

  const pick = ({ id, name, hex, code, categoryIds }: (typeof colors)[number]) => ({ id, name, hex, code, categoryIds });

  return (
    <DesignEditor
      key={design.id}
      design={design}
      colors={colors.map(pick)}
      extraColors={usedInactive.map(pick)}
      categories={categories.filter((c) => c.active).map(({ id, name, hex }) => ({ id, name, hex }))}
      // Inactive libraries stay listed only if this design is already in them.
      libraries={libraries
        .filter((l) => l.active || design.libraryIds.includes(l.id))
        .map(({ id, name, slug, active }) => ({ id, name, slug, active }))}
    />
  );
}
