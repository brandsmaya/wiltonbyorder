import type { Metadata } from "next";
import { requireCustomer } from "@/lib/customer";
import { logoUrl } from "@/lib/logo";
import { AccountDetailsForm, PasswordForm } from "./MyAccountForms";
import styles from "../customer.module.css";

export const metadata: Metadata = { title: "My Account · Wilton Weavers" };

export default async function MyAccountPage() {
  const customer = await requireCustomer();
  return (
    <div className={styles.account}>
      <section className={styles.accountCol} aria-labelledby="details-title">
        <h1 id="details-title" className={styles.accountTitle}>
          Account Details
        </h1>
        <AccountDetailsForm
          name={customer.name}
          email={customer.email}
          currentLogo={customer.logoVersion ? logoUrl(customer.id, customer.logoVersion) : null}
        />
      </section>
      <section className={styles.accountCol} aria-labelledby="password-title">
        <h2 id="password-title" className={styles.accountTitle}>
          Password
        </h2>
        <PasswordForm />
      </section>
    </div>
  );
}
