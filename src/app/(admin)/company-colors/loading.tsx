import ui from "../ui.module.css";
import styles from "./colors.module.css";

export default function Loading() {
  return (
    <section className={ui.page} aria-busy="true" aria-label="Loading company colours">
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Company Colors</h1>
      </div>
      <ul className={styles.grid}>
        {Array.from({ length: 16 }, (_, i) => (
          <li key={i} className={ui.skeleton} style={{ height: 153 }} />
        ))}
      </ul>
    </section>
  );
}
