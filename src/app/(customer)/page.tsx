import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/customer";
import { getDesigns } from "@/lib/designs";
import RememberCollectionUrl from "../(admin)/collection/RememberCollectionUrl";
import Pagination from "../(admin)/_components/Pagination";
import { EyeIcon } from "../_shared/UserDesignGrid";
import styles from "../(admin)/collection/collection.module.css";

export const metadata: Metadata = { title: "Collection · Wilton Weavers" };

type Search = { library?: string; q?: string; page?: string };

function hrefFor(params: Search) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return `/${qs ? `?${qs}` : ""}`;
}

/** The customer's home page: designs in the libraries their account may see. */
export default async function CustomerCollectionPage({ searchParams }: PageProps<"/">) {
  const customer = await requireCustomer();

  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const q = one(raw.q)?.trim() || undefined;
  const libraries = customer.libraries;
  const library = libraries.find((l) => l.slug === one(raw.library));

  const { designs, total, page, pageCount } = libraries.length
    ? await getDesigns({
        libraryId: library?.id,
        libraryIds: library ? undefined : libraries.map((l) => l.id),
        search: q,
        page: Number(one(raw.page)) || 1,
      })
    : { designs: [], total: 0, page: 1, pageCount: 1 };

  const base: Search = { library: library?.slug, q };

  return (
    <div className={styles.layout}>
      <RememberCollectionUrl />
      <aside className={styles.sidebar} aria-label="Filter designs">
        <h2 className={styles.filterTitle}>Filter:</h2>
        <ul className={styles.filterList}>
          <li>
            <FilterLink href={hrefFor({ q })} active={!library} all>
              All
            </FilterLink>
          </li>
          {libraries.map((l) => (
            <li key={l.id}>
              <FilterLink href={hrefFor({ library: l.slug, q })} active={library?.id === l.id}>
                {l.name}
              </FilterLink>
            </li>
          ))}
        </ul>
      </aside>

      <section className={styles.content}>
        <h1 className="sr-only">Collection</h1>
        {q && (
          <p className={styles.subtitle}>
            {total} result{total === 1 ? "" : "s"} for &ldquo;{q}&rdquo; ·{" "}
            <Link href={hrefFor({ library: base.library })}>Clear search</Link>
          </p>
        )}

        {designs.length === 0 ? (
          <div className={styles.empty}>
            {!libraries.length ? (
              <>No designs have been shared with your account yet. Please contact Wilton Weavers.</>
            ) : q ? (
              <>No designs match &ldquo;{q}&rdquo;{library ? ` in ${library.name}` : ""}.</>
            ) : (
              <>There are no designs in {library ? library.name : "your libraries"} yet.</>
            )}
          </div>
        ) : (
          <ul className={styles.grid}>
            {designs.map((d) => (
              <li key={d.id}>
                <Link href={`/designs/${encodeURIComponent(d.id)}`} className={styles.card}>
                  <div
                    className={styles.tile}
                    style={{
                      backgroundImage: `url("${d.imageUrl}")`,
                      backgroundSize: d.width && d.height ? `${d.width}px ${d.height}px` : undefined,
                    }}
                    role="img"
                    aria-label={`Design ${d.number}`}
                  >
                    <span className={styles.overlay} aria-hidden="true">
                      <span className={styles.overlayLabel}>View Design</span> <EyeIcon />
                    </span>
                  </div>
                  <p className={styles.number}>{d.number}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {pageCount > 1 && (
          <Pagination
            page={page}
            pageCount={pageCount}
            hrefForPage={(p) => hrefFor({ ...base, page: p > 1 ? String(p) : undefined })}
          />
        )}
      </section>
    </div>
  );
}

function FilterLink({ href, active, all, children }: { href: string; active: boolean; all?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`${styles.filterLink} ${all ? styles.filterLinkAll : ""} ${active ? styles.filterLinkActive : ""}`}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
