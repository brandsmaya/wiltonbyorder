import grid from "../../../(admin)/collection/collection.module.css";
import styles from "../../customer.module.css";

export default function Loading() {
  return (
    <section className={styles.libraryContent} aria-busy="true" aria-label="Loading sample requests">
      <div className={grid.skeleton} style={{ height: 30, width: 180 }} />
      <div className={grid.skeleton} style={{ height: 36, width: 280, marginTop: 20 }} />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={grid.skeleton} style={{ height: 72, marginTop: 10 }} />
      ))}
    </section>
  );
}
