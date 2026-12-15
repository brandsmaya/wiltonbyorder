import Link from "next/link";
import styles from "../customer.module.css";

/** "Designs | Sample Requests" switch at the top of My Library. */
export default function LibraryTabs({ current, sampleCount }: { current: "designs" | "samples"; sampleCount?: number }) {
  return (
    <nav className={styles.libraryTabs} aria-label="My Library">
      <Link
        href="/my-library"
        className={`${styles.libraryTab} ${current === "designs" ? styles.libraryTabActive : ""}`}
        aria-current={current === "designs" ? "page" : undefined}
      >
        Designs
      </Link>
      <Link
        href="/my-library/samples"
        className={`${styles.libraryTab} ${current === "samples" ? styles.libraryTabActive : ""}`}
        aria-current={current === "samples" ? "page" : undefined}
      >
        Sample Requests{sampleCount ? <span className={styles.tabCount}>{sampleCount}</span> : null}
      </Link>
    </nav>
  );
}
