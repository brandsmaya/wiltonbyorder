import Link from "next/link";
import type { UserDesignItem } from "@/lib/user-designs";
import grid from "../(admin)/collection/collection.module.css";
import styles from "../(customer)/customer.module.css";

/** Tiles of a customer's saved designs (My Library, and the admin's view of it). */
export default function UserDesignGrid({ designs, hrefFor }: { designs: UserDesignItem[]; hrefFor: (id: string) => string }) {
  return (
    <ul className={grid.grid}>
      {designs.map((d) => (
        <li key={d.id}>
          <Link href={hrefFor(d.id)} className={grid.card}>
            <div
              className={grid.tile}
              style={{
                backgroundImage: `url("${d.imageUrl}")`,
                backgroundSize: d.width && d.height ? `${d.width}px ${d.height}px` : undefined,
              }}
              role="img"
              aria-label={`${d.name}${d.sourceNumber ? `, based on design ${d.sourceNumber}` : ""}`}
            >
              <span className={grid.overlay} aria-hidden="true">
                <span className={grid.overlayLabel}>View Design</span> <EyeIcon />
              </span>
            </div>
            <p className={styles.caption}>
              <span className={styles.captionName}>{d.name}</span>
              {d.sourceNumber && <span className={styles.captionSource}>Based on {d.sourceNumber}</span>}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function EyeIcon() {
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M1.5 10C4.5 4.5 9 1.5 14 1.5S23.5 4.5 26.5 10C23.5 15.5 19 18.5 14 18.5S4.5 15.5 1.5 10Z" />
      <circle cx="14" cy="10" r="4" />
    </svg>
  );
}
