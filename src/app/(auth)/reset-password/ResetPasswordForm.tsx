"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { setPasswordFromLink, type SetPasswordState } from "@/lib/password-actions";
import styles from "../auth.module.css";

const initial: SetPasswordState = { status: "idle" };

export default function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [state, action, pending] = useActionState(setPasswordFromLink, initial);
  // Controlled, so React doesn't clear what was typed when the action returns an error.
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const hasError = state.status === "error";

  if (!token) {
    return (
      <>
        <p className={`${styles.message} ${styles.error}`} role="alert">
          This link is incomplete. Open the full link you were sent, or ask for a new one.
        </p>
        <Link href="/forgot-password" className={styles.link}>
          Get a new link
        </Link>
      </>
    );
  }

  return (
    <>
      <form className={`${styles.form} ${styles.formTight}`} action={action} noValidate>
        <input type="hidden" name="token" value={token} />
        <div className={styles.field}>
          <label htmlFor="password" className={styles.srOnly}>
            New password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            placeholder="New password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={hasError && !state.expired}
            aria-describedby={state.message ? "set-message" : undefined}
            className={styles.input}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="confirm" className={styles.srOnly}>
            Confirm password
          </label>
          <input
            id="confirm"
            name="confirm"
            type="password"
            placeholder="Confirm password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={hasError && !state.expired}
            className={styles.input}
          />
        </div>

        {state.message && (
          <p id="set-message" role="alert" className={`${styles.message} ${styles.error}`}>
            {state.message}
          </p>
        )}

        <button type="submit" className={`${styles.button} ${styles.buttonTight}`} disabled={pending}>
          {pending ? "Saving…" : "Set Password"}
        </button>
      </form>

      <Link href={state.expired ? "/forgot-password" : "/login"} className={styles.link}>
        {state.expired ? "Get a new link" : "Back to login"}
      </Link>
    </>
  );
}
