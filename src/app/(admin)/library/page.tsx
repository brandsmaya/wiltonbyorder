import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { deleteLibrary } from "@/lib/library-actions";
import { listLibraries } from "@/lib/libraries-data";
import DeleteButton from "../_components/DeleteButton";
import { PencilIcon, PlusCircleIcon } from "../_components/icons";
import ui from "../ui.module.css";
import styles from "./library.module.css";

export const metadata: Metadata = { title: "Libraries · Wilton Weavers" };

export default async function LibrariesPage() {
  await requireAdmin();
  const libraries = await listLibraries();

  return (
    <section className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Libraries</h1>
        <Link href="/library/new" className={ui.addButton}>
          Add New Library <PlusCircleIcon />
        </Link>
      </div>

      {libraries.length === 0 ? (
        <div className={ui.empty}>
          No libraries yet. Libraries group your designs, for example Geometric, Floral or Stripes.
          <br />
          <Link href="/library/new">Add the first library</Link>
        </div>
      ) : (
        <div role="table" aria-label="Libraries">
          <div className={styles.header} role="row">
            <span role="columnheader">Library</span>
            <span role="columnheader">Status</span>
            <span role="columnheader" className={styles.srHeader}>
              Actions
            </span>
          </div>
          <ul className={styles.list} role="rowgroup">
            {libraries.map((l) => (
              <li key={l.id} role="row" className={`${styles.row} ${l.active ? "" : styles.rowInactive}`}>
                <span role="cell" className={styles.nameCell}>
                  <span className={styles.initial} aria-hidden="true">
                    {l.name.charAt(0).toUpperCase()}
                  </span>
                  <span className={styles.nameText}>{l.name}</span>
                </span>
                <span role="cell" className={styles.statusCell}>
                  <span className={`${ui.badge} ${l.active ? ui.badgeActive : ui.badgeInactive}`}>
                    {l.active ? "Active" : "Inactive"}
                  </span>
                </span>
                <span role="cell" className={styles.actionsCell}>
                  <span className={styles.actions}>
                    <Link
                      href={`/library/${l.id}/edit`}
                      className={ui.iconAction}
                      aria-label={`Edit ${l.name}`}
                      title="Edit"
                    >
                      <PencilIcon />
                    </Link>
                    <DeleteButton
                      action={deleteLibrary.bind(null, l.id)}
                      label={`Delete ${l.name}`}
                      confirmText={`Delete the “${l.name}” library? This can't be undone.`}
                    />
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
