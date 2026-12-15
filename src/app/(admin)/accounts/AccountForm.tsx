"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  deleteAccountAndReturn,
  resetAccountPassword,
  saveAccount,
  type AccountSaveState,
} from "@/lib/account-actions";
import type { AccountItem } from "@/lib/accounts-data";
import CategoryMultiSelect from "../_components/CategoryMultiSelect";
import { FormActions, StatusToggle, TextField } from "../_components/FormParts";
import { TrashIcon } from "../_components/icons";
import ui from "../ui.module.css";
import styles from "./accounts.module.css";

type LibraryOption = { id: string; name: string; active: boolean };

type Props = {
  account?: AccountItem;
  libraries: LibraryOption[];
  /** Edit only: designs the customer saved to their own library. */
  designCount?: number;
};

export default function AccountForm({ account, libraries, designCount }: Props) {
  const [state, action, pending] = useActionState<AccountSaveState, FormData>(
    saveAccount.bind(null, account?.id ?? null),
    { status: "idle" }
  );
  const [name, setName] = useState(account?.name ?? "");
  const [email, setEmail] = useState(account?.email ?? "");
  const [chosen, setChosen] = useState<string[]>(account?.libraryIds ?? []);
  const [active, setActive] = useState(account?.active ?? true);

  const [resetLink, setResetLink] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();

  // After "Save" on Add Account: show the link the new user needs.
  if (state.status === "created" && state.link) {
    return (
      <div className={ui.formWrap}>
        <div className={ui.formCard}>
          <h1 className={ui.formTitle}>Account Created</h1>
          <LinkPanel
            title={`Send ${name} their set-password link`}
            text={`${email} has no password yet. Send them this link so they can choose one. It works once and expires in 7 days. You can make a new link any time with Reset Password.`}
            link={state.link}
          />
          <div className={styles.doneRow}>
            <Link href="/accounts" className={`${ui.saveButton} ${styles.doneButton}`}>
              Done
            </Link>
            <Link href={`/accounts/${state.accountId}/edit`} className={styles.secondaryButton}>
              Open account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function resetPassword() {
    setActionError(null);
    startBusy(async () => {
      const res = await resetAccountPassword(account!.id);
      if (res.ok) setResetLink(res.link);
      else setActionError(res.message);
    });
  }

  function remove() {
    if (!window.confirm(`Delete the account for “${account!.name}” (${account!.email})? They won't be able to log in. This can't be undone.`)) return;
    setActionError(null);
    startBusy(async () => {
      const res = await deleteAccountAndReturn(account!.id);
      if (!res.ok) setActionError(res.message ?? "Couldn't delete the account. Please try again.");
    });
  }

  return (
    <div className={ui.formWrap}>
      <form className={ui.formCard} action={action} noValidate>
        <h1 className={ui.formTitle}>{account ? "Edit Account" : "Add Account"}</h1>

        <TextField
          id="name"
          name="name"
          label="Name"
          required
          value={name}
          onChange={setName}
          placeholder="John Doe"
          error={state.fieldErrors?.name}
        />
        <TextField
          id="email"
          name="email"
          label="Email"
          type="email"
          required
          value={email}
          onChange={setEmail}
          placeholder="Email"
          autoComplete="off"
          error={state.fieldErrors?.email}
        />
        <CategoryMultiSelect
          label="Account Permission"
          name="libraries"
          options={libraries}
          value={chosen}
          onChange={setChosen}
          error={state.fieldErrors?.libraries}
          placeholder="Choose the libraries this account can see"
          emptyText="No libraries yet. Add them under Library."
        />
        <p className={ui.hint}>
          The account only sees designs in these libraries. With none chosen, it sees no designs.
        </p>

        <StatusToggle checked={active} onChange={setActive} />

        {account && (
          <>
            <div className={styles.usage}>
              <span className={styles.usageTitle}>User libraries</span>
              <span className={styles.usageCount}>
                <strong>{designCount ?? 0}</strong> Design{designCount === 1 ? "" : "s"}
              </span>
              <Link href={`/accounts/${account.id}/library`} className={styles.viewLink}>
                View
              </Link>
              <span className={styles.usageNote}>Designs this customer recoloured and saved to their own library.</span>
            </div>

            <div className={styles.secondaryActions}>
              <button type="button" className={styles.secondaryButton} onClick={resetPassword} disabled={busy}>
                <ResetIcon /> Reset Password
              </button>
              <button
                type="button"
                className={`${styles.secondaryButton} ${styles.dangerButton}`}
                onClick={remove}
                disabled={busy}
              >
                <TrashIcon size={20} /> Delete Account
              </button>
            </div>

            {resetLink && (
              <LinkPanel
                title="New set-password link"
                text={`Send this to ${account.email}. It works once and expires in 7 days. Their current password keeps working until they use it, and any earlier link stops working.`}
                link={resetLink}
              />
            )}
            {actionError && (
              <p className={ui.errorBanner} role="alert">
                {actionError}
              </p>
            )}
          </>
        )}

        {state.message && (
          <p className={ui.errorBanner} role="alert">
            {state.message}
          </p>
        )}
        <FormActions cancelHref="/accounts" pending={pending} />
      </form>
    </div>
  );
}

function LinkPanel({ title, text, link }: { title: string; text: string; link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.linkPanel} role="status">
      <p className={styles.linkPanelTitle}>{title}</p>
      <p className={styles.linkPanelText}>{text}</p>
      <div className={styles.linkRow}>
        <input
          className={styles.linkInput}
          value={link}
          readOnly
          aria-label="Set-password link"
          onFocus={(e) => e.currentTarget.select()}
        />
        <button
          type="button"
          className={styles.copyButton}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              window.prompt("Copy this link:", link);
            }
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}

function ResetIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M3.5 10a6.5 6.5 0 1 0 2-4.7" strokeLinecap="round" />
      <path d="M3 2.5v4h4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
