"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "@/lib/auth-actions";
import styles from "../auth.module.css";

const initial: FormState = { status: "idle" };

export default function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  const hasError = state.status === "error";

  return (
    <>
      <form className={`${styles.form} ${styles.formTight}`} action={action} noValidate>
        <div className={styles.field}>
          <label htmlFor="email" className={styles.srOnly}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
            required
            defaultValue={state.fields?.email}
            aria-invalid={hasError}
            aria-describedby={state.message ? "reset-message" : undefined}
            className={styles.input}
          />
        </div>

        {state.message && (
          <p
            id="reset-message"
            role={hasError ? "alert" : "status"}
            className={`${styles.message} ${hasError ? styles.error : styles.success}`}
          >
            {state.message}
          </p>
        )}

        <button
          type="submit"
          className={`${styles.button} ${styles.buttonTight}`}
          disabled={pending}
        >
          {pending ? "Submitting…" : "Submit"}
        </button>
      </form>

      <Link href="/login" className={styles.link}>
        Back to login
      </Link>
    </>
  );
}
