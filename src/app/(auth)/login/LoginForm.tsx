"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type FormState } from "@/lib/auth-actions";
import styles from "../auth.module.css";

const initial: FormState = { status: "idle" };

export default function LoginForm() {
  const [state, action, pending] = useActionState(login, initial);
  const hasError = state.status === "error";

  return (
    <>
      <form className={styles.form} action={action} noValidate>
        <div className={styles.field}>
          <label htmlFor="login" className={styles.srOnly}>
            Login
          </label>
          <input
            id="login"
            name="login"
            type="text"
            placeholder="Login"
            autoComplete="username"
            autoCapitalize="none"
            required
            defaultValue={state.fields?.login}
            aria-invalid={hasError}
            aria-describedby={hasError ? "login-error" : undefined}
            className={styles.input}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="password" className={styles.srOnly}>
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            required
            aria-invalid={hasError}
            aria-describedby={hasError ? "login-error" : undefined}
            className={styles.input}
          />
        </div>

        {hasError && (
          <p id="login-error" role="alert" className={`${styles.message} ${styles.error}`}>
            {state.message}
          </p>
        )}

        <button type="submit" className={styles.button} disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <Link href="/forgot-password" className={styles.link}>
        Forget password?
      </Link>
    </>
  );
}
