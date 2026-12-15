import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { deleteColor } from "@/lib/color-actions";
import { listColors } from "@/lib/colors-data";
import DeleteButton from "../_components/DeleteButton";
import { PencilIcon, PlusCircleIcon } from "../_components/icons";
import Pagination from "../_components/Pagination";
import ui from "../ui.module.css";
import styles from "./colors.module.css";

export const metadata: Metadata = { title: "Company Colors · Wilton Weavers" };

export default async function CompanyColorsPage({ searchParams }: PageProps<"/company-colors">) {
  await requireAdmin();
  const sp = await searchParams;
  const pageParam = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const { colors, page, pageCount } = await listColors({ page: pageParam });

  return (
    <section className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Company Colors</h1>
        <Link href="/company-colors/new" className={ui.addButton}>
          Add New Color <PlusCircleIcon />
        </Link>
      </div>

      {colors.length === 0 ? (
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
                    href={`/company-colors/${c.id}/edit`}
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
          hrefForPage={(p) => (p > 1 ? `/company-colors?page=${p}` : "/company-colors")}
        />
      )}
    </section>
  );
}
