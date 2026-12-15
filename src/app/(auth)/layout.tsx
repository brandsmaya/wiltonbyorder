import Image from "next/image";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <section className={styles.formColumn}>
          <Image
            src="/images/logo.png"
            alt="Wilton Weavers"
            width={179}
            height={56}
            priority
            className={styles.logo}
          />
          {children}
          <p className={styles.footer}>
            Don&rsquo;t have an account write an email to{" "}
            <a href="mailto:support@wilton.in">support@wilton.in</a> to create a new
            account for you
          </p>
        </section>
        <div className={styles.imageColumn} aria-hidden="true">
          <Image
            src="/images/home.webp"
            alt=""
            fill
            sizes="625px"
            priority
            className={styles.image}
          />
        </div>
      </div>
    </main>
  );
}
