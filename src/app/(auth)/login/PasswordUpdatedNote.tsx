"use client";

import { useSearchParams } from "next/navigation";
import styles from "../auth.module.css";

/** Confirmation after setting a password from a link (/login?password=updated). */
export default function PasswordUpdatedNote() {
  const params = useSearchParams();
  if (params.get("ended") === "1") {
    return (
      <p className={`${styles.message} ${styles.error}`} role="status">
        You have been signed out because your account is no longer active.
      </p>
    );
  }
  if (params.get("password") !== "updated") return null;
  return (
    <p className={`${styles.message} ${styles.success}`} role="status">
      Your password has been set. You can log in now.
    </p>
  );
}
