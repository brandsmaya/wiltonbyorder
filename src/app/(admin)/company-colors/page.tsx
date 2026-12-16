import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { deleteColor } from "@/lib/color-actions";
import { Suspense } from "react";
import { listColorCategories, listColors } from "@/lib/colors-data";
import DeleteButton from "../_components/DeleteButton";
import { PencilIcon, PlusCircleIcon } from "../_components/icons";
import Pagination from "../_components/Pagination";
import ui from "../ui.module.css";
import ColorSearch from "./ColorSearch";
import styles from "./colors.module.css";

export const metadata: Metadata = { title: "Company Colors · Wilton Weavers" };

export default async function CompanyColorsPage({ searchParams }: PageProps<"/company-colors">) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const pageParam = Number(one(sp.page)) || 1;
  const q = one(sp.q).trim();
  const categoryId = one(sp.category);
  const [{ colors, total, page, pageCount }, categories] = await Promise.all([
    listColors({ page: pageParam, q, categoryId }),
    listColorCategories(),
  ]);
  const filtering = !!(q || categoryId);
  const categoryName = categories.find((c) => c.id === categoryId)?.name;

  // This list's own address, so Edit → Save/Cancel comes back to the same results.
  const listHref = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (categoryId) u.set("category", categoryId);
    if (p > 1) u.set("page", String(p));
    return `/company-colors${u.size ? `?${u}` : ""}`;
  };
  const back = encodeURIComponent(listHref(page));

  return (
    <section className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Company Colors</h1>
        <Link href="/company-colors/new" className={ui.addButton}>
          Add New Color <PlusCircleIcon />
        </Link>
      </div>

      <Suspense>
        <ColorSearch categories={categories} />
      </Suspense>
      <p className={styles.resultCount} role="status">
        {filtering ? (
          <>
            {total} colour{total === 1 ? "" : "s"}
            {q && <> matching “{q}”</>}
            {categoryName && <> in {categoryName}</>}
          </>
        ) : (
          <>{total} colours</>
        )}
      </p>

      {colors.length === 0 && filtering ? (
        <div className={ui.empty}>
          No colours match your search.
          <br />
          Try part of the name, or the code without TCX (e.g. 16-1325).
        </div>
      ) : colors.length === 0 ? (
        <div className={ui.empty}>
          No company colours yet.
          <br />
          <Link href="/company-colors/new">Add the first colour</Link> with its Pantone code.
        </div>
      ) : (
        <ul className={styles.grid}>
          {colors.map((c) => (
            <li key={c.id} className={`${styles.card} ${c.active ? "" : styles.cardInactive}`}>
              <div
                className={styles.swatch}
                style={{ background: c.hex }}
                role="img"
                aria-label={`${c.name}, ${c.hex}`}
              />
              <div className={styles.body}>
                <p className={styles.name}>
                  {c.name}
                  {!c.active && <span className={styles.inactiveTag}>Inactive</span>}
                </p>
                <p className={styles.code}>{c.code}</p>
                <div className={styles.actions}>
                  <Link
                    href={`/company-colors/${c.id}/edit?back=${back}`}
                    className={ui.iconAction}
                    aria-label={`Edit ${c.name}`}
                  >
                    <PencilIcon size={22} /> Edit
                  </Link>
                  <DeleteButton
                    action={deleteColor.bind(null, c.id)}
                    label={`Delete ${c.name}`}
                    confirmText={`Delete “${c.name}” (${c.code})? This can't be undone.`}
                    showText
                    iconSize={20}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && (
        <Pagination
          page={page}
          pageCount={pageCount}
          hrefForPage={listHref}
        />
      )}
    </section>
  );
}
