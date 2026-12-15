import Link from "next/link";
import styles from "./Pagination.module.css";

/** Page numbers with ellipses: 1 2 3 4 … 10, 1 … 4 5 6 … 10, etc. */
function pageWindow(page: number, count: number): (number | "gap")[] {
  if (count <= 6) return Array.from({ length: count }, (_, i) => i + 1);
  const pages = new Set([1, count, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= count - 2) [count - 3, count - 2, count - 1].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= count).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

export default function Pagination({
  page,
  pageCount,
  hrefForPage,
}: {
  page: number;
  pageCount: number;
  hrefForPage: (p: number) => string;
}) {
  return (
    <nav className={styles.pagination} aria-label="Pages">
      <ul className={styles.pageList}>
        <li>
          {page > 1 ? (
            <Link href={hrefForPage(page - 1)} className={`${styles.pageItem} ${styles.pageArrow}`} aria-label="Previous page">
              <ChevronIcon dir="left" />
            </Link>
          ) : (
            <span className={`${styles.pageItem} ${styles.pageDisabled}`} aria-hidden="true">
              <ChevronIcon dir="left" />
            </span>
          )}
        </li>
        {pageWindow(page, pageCount).map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`}>
              <span className={`${styles.pageItem} ${styles.pageGap}`}>…</span>
            </li>
          ) : (
            <li key={p}>
              <Link
                href={hrefForPage(p)}
                className={`${styles.pageItem} ${p === page ? styles.pageItemActive : ""}`}
                aria-current={p === page ? "page" : undefined}
              >
                {p}
              </Link>
            </li>
          )
        )}
        <li>
          {page < pageCount ? (
            <Link href={hrefForPage(page + 1)} className={`${styles.pageItem} ${styles.pageArrow}`} aria-label="Next page">
              <ChevronIcon dir="right" />
            </Link>
          ) : (
            <span className={`${styles.pageItem} ${styles.pageDisabled}`} aria-hidden="true">
              <ChevronIcon dir="right" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}

function ChevronIcon({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="10" height="14" viewBox="0 0 10 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d={dir === "left" ? "M7.5 1.5 2.5 7l5 5.5" : "M2.5 1.5 7.5 7l-5 5.5"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
