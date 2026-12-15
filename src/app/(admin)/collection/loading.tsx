import styles from "./collection.module.css";

export default function Loading() {
  return (
    <div className={styles.layout} aria-busy="true" aria-label="Loading designs">
      <aside className={styles.sidebar}>
        <h2 className={styles.filterTitle}>Filter:</h2>
      </aside>
      <section className={styles.content}>
        <div className={styles.toolbar}>
          <h1 className={styles.title}>Collection</h1>
        </div>
        <ul className={styles.grid}>
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i}>
              <div className={`${styles.tile} ${styles.skeleton}`} />
              <p className={styles.number}>&nbsp;</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
