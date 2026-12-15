import grid from "../../(admin)/collection/collection.module.css";
import styles from "../customer.module.css";

export default function Loading() {
  return (
    <section className={styles.libraryContent} aria-busy="true" aria-label="Loading My Library">
      <div className={grid.skeleton} style={{ height: 30, width: 180 }} />
      <ul className={grid.grid}>
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i}>
            <div className={`${grid.tile} ${grid.skeleton}`} />
          </li>
        ))}
      </ul>
    </section>
  );
}
