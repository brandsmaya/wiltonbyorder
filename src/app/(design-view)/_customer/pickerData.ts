import "server-only";
import { getColorsByIds, listActiveColors, listColorCategories } from "@/lib/colors-data";

/** Company colours and categories for the colour picker, plus inactive colours the design still uses. */
export async function pickerData(usedColorIds: string[]) {
  const [colors, categories] = await Promise.all([listActiveColors(), listColorCategories()]);
  const activeIds = new Set(colors.map((c) => c.id));
  const usedInactive = await getColorsByIds(usedColorIds.filter((id) => !activeIds.has(id)));
  const pick = ({ id, name, hex, code, categoryIds }: (typeof colors)[number]) => ({ id, name, hex, code, categoryIds });
  return {
    colors: colors.map(pick),
    extraColors: usedInactive.map(pick),
    categories: categories.filter((c) => c.active).map(({ id, name, hex }) => ({ id, name, hex })),
  };
}
