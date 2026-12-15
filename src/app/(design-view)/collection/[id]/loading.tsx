import styles from "../../designView.module.css";

export default function Loading() {
  return (
    <div className={styles.editor} aria-busy="true" aria-label="Loading design">
      <div className={`${styles.preview} ${styles.skeleton}`} />
      <div className={styles.panel}>
        <div className={styles.skeleton} style={{ height: 20, width: 80 }} />
        <div className={styles.skeleton} style={{ height: 50, width: 160, marginTop: 16 }} />
        <div className={styles.skeleton} style={{ height: 240, marginTop: 40 }} />
      </div>
    </div>
  );
}
