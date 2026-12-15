import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "./LoginForm";
import PasswordUpdatedNote from "./PasswordUpdatedNote";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "Login · Wilton Weavers" };

export default function LoginPage() {
  return (
    <>
      <h1 className={styles.title}>Login</h1>
      <Suspense>
        <PasswordUpdatedNote />
      </Suspense>
      <LoginForm />
    </>
  );
}
