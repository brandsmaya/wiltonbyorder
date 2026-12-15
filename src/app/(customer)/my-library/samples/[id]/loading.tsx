import grid from "../../../../(admin)/collection/collection.module.css";
import styles from "../../../customer.module.css";

export default function Loading() {
  return (
    <section className={styles.libraryContent} aria-busy="true" aria-label="Loading sample request">
      <div className={grid.skeleton} style={{ height: 30, width: 260 }} />
      <div className={grid.skeleton} style={{ height: 90, marginTop: 20 }} />
      <div className={grid.skeleton} style={{ height: 360, marginTop: 20 }} />
    </section>
  );
}
