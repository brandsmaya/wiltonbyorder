import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { deleteColorCategory } from "@/lib/color-actions";
import { listColorCategories } from "@/lib/colors-data";
import DeleteButton from "../_components/DeleteButton";
import { PencilIcon, PlusCircleIcon } from "../_components/icons";
import ui from "../ui.module.css";
import styles from "./category.module.css";

export const metadata: Metadata = { title: "Color Category · Wilton Weavers" };

export default async function ColorCategoryPage() {
  await requireAdmin();
  const categories = await listColorCategories();

  return (
    <section className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Color Category</h1>
        <Link href="/color-category/new" className={ui.addButton}>
          Add New Color Category <PlusCircleIcon />
        </Link>
      </div>

      {categories.length === 0 ? (
        <div className={ui.empty}>
          No colour categories yet.
          <br />
          <Link href="/color-category/new">Add the first one</Link>, for example Reds, Greys or Blues.
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.colName}>Color Category</th>
                <th className={styles.colHex}>Color Icon / Hex Color code</th>
                <th>Status</th>
                <th className={styles.colActions}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} className={c.active ? undefined : styles.rowInactive}>
                  <td>{c.name}</td>
                  <td>
                    <span className={styles.hexCell}>
                      <span className={styles.swatch} style={{ background: c.hex }} aria-hidden="true" />
                      {c.hex}
                    </span>
                  </td>
                  <td>
                    <span className={`${ui.badge} ${c.active ? ui.badgeActive : ui.badgeInactive}`}>
                      {c.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className={styles.colActions}>
                    <span className={styles.actions}>
                      <Link
                        href={`/color-category/${c.id}/edit`}
                        className={ui.iconAction}
                        aria-label={`Edit ${c.name}`}
                        title="Edit"
                      >
                        <PencilIcon />
                      </Link>
                      <DeleteButton
                        action={deleteColorCategory.bind(null, c.id)}
                        label={`Delete ${c.name}`}
                        confirmText={`Delete the “${c.name}” category? It will also be removed from any colours that use it. This can't be undone.`}
                      />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
