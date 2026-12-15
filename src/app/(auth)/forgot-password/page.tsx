import type { Metadata } from "next";
import ForgotPasswordForm from "./ForgotPasswordForm";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "Forget Password · Wilton Weavers" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className={styles.title}>Forget Password</h1>
      <p className={styles.intro}>
        Enter the email associated with your account and an instruction will be sent to your
        email for resetting of the password
      </p>
      <ForgotPasswordForm />
    </>
  );
}
