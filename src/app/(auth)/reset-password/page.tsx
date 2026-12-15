import type { Metadata } from "next";
import { Suspense } from "react";
import ResetPasswordForm from "./ResetPasswordForm";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "Set Password · Wilton Weavers" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className={styles.title}>Set Password</h1>
      <p className={styles.intro}>Choose a password for your Wilton Weavers account. Use at least 8 characters.</p>
      {/* The token comes from the link's address, which is only known at request time. */}
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </>
  );
}
