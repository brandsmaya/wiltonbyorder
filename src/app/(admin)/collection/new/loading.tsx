import styles from "../_shared/designEditor.module.css";

export default function Loading() {
  return (
    <div className={styles.centerWrap} aria-busy="true" aria-label="Loading">
      <div className={styles.card}>
        <div className={styles.dropzone} />
      </div>
    </div>
  );
}
