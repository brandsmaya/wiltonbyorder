import type { Metadata } from "next";
import Link from "next/link";
import { deleteAccount } from "@/lib/account-actions";
import { listAccounts } from "@/lib/accounts-data";
import { requireAdmin } from "@/lib/auth";
import DeleteButton from "../_components/DeleteButton";
import { PencilIcon, PlusCircleIcon } from "../_components/icons";
import ui from "../ui.module.css";
import styles from "./accounts.module.css";

export const metadata: Metadata = { title: "Accounts · Wilton Weavers" };

export default async function AccountsPage() {
  await requireAdmin();
  const accounts = await listAccounts();

  return (
    <section className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Accounts</h1>
        <Link href="/accounts/new" className={ui.addButton}>
          Add Account <PlusCircleIcon />
        </Link>
      </div>

      {accounts.length === 0 ? (
        <div className={ui.empty}>
          No accounts yet. Accounts are your customers&rsquo; logins; each sees only the libraries you give it.
          <br />
          <Link href="/accounts/new">Add the first account</Link>
        </div>
      ) : (
        <div role="table" aria-label="Accounts">
          <div className={styles.header} role="row">
            <span role="columnheader">Account</span>
            <span role="columnheader">Status</span>
            <span role="columnheader">Email Address</span>
            <span role="columnheader" className={styles.srHeader}>
              Actions
            </span>
          </div>
          <ul className={styles.list} role="rowgroup">
            {accounts.map((a) => (
              <li key={a.id} role="row" className={`${styles.row} ${a.active ? "" : styles.rowInactive}`}>
                <span role="cell" className={styles.nameCell}>
                  <span className={styles.initial} aria-hidden="true">
                    {a.name.charAt(0).toUpperCase()}
                  </span>
                  <Link href={`/accounts/${a.id}/edit`} className={styles.nameText}>
                    {a.name}
                  </Link>
                </span>
                <span role="cell" className={styles.statusCell}>
                  <span className={`${ui.badge} ${a.active ? ui.badgeActive : ui.badgeInactive}`}>
                    {a.active ? "Active" : "Inactive"}
                  </span>
                </span>
                <span role="cell" className={styles.emailCell}>
                  <a href={`mailto:${a.email}`}>{a.email}</a>
                </span>
                <span role="cell" className={styles.actionsCell}>
                  <span className={styles.actions}>
                    <Link
                      href={`/accounts/${a.id}/edit`}
                      className={ui.iconAction}
                      aria-label={`Edit ${a.name}`}
                      title="Edit"
                    >
                      <PencilIcon />
                    </Link>
                    <DeleteButton
                      action={deleteAccount.bind(null, a.id)}
                      label={`Delete ${a.name}`}
                      confirmText={`Delete the account for “${a.name}” (${a.email})? They won't be able to log in. This can't be undone.`}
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
