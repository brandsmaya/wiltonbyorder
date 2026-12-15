import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getDesigns } from "@/lib/designs";
import { listLibraries } from "@/lib/libraries-data";
import Pagination from "../_components/Pagination";
import RememberCollectionUrl from "./RememberCollectionUrl";
import { PlusCircleIcon } from "../_components/icons";
import styles from "./collection.module.css";

export const metadata: Metadata = { title: "Collection · Wilton Weavers" };

type Search = { library?: string; q?: string; page?: string };

function hrefFor(params: Search) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return `/collection${qs ? `?${qs}` : ""}`;
}

export default async function CollectionPage({ searchParams }: PageProps<"/collection">) {
  await requireAdmin();

  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const libraryParam = one(raw.library);
  const q = one(raw.q)?.trim() || undefined;
  const pageParam = Number(one(raw.page)) || 1;

  const libraries = await listLibraries({ activeOnly: true });
  const library = libraries.find((l) => l.slug === libraryParam);
  const { designs, total, page, pageCount } = await getDesigns({
    libraryId: library?.id,
    search: q,
    page: pageParam,
  });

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
        <div className={styles.toolbar}>
          <div>
            <h1 className={styles.title}>Collection</h1>
            {q && (
              <p className={styles.subtitle}>
                {total} result{total === 1 ? "" : "s"} for &ldquo;{q}&rdquo; ·{" "}
                <Link href={hrefFor({ library: base.library })}>Clear search</Link>
              </p>
            )}
          </div>
          <Link href="/collection/new" className={styles.newButton}>
            New Design <PlusCircleIcon />
          </Link>
        </div>

        {designs.length === 0 ? (
          <div className={styles.empty}>
            {q ? (
              <>No designs match &ldquo;{q}&rdquo;{library ? ` in ${library.name}` : ""}.</>
            ) : library ? (
              <>There are no designs in {library.name} yet.</>
            ) : (
              <>No designs have been uploaded yet.</>
            )}
            <br />
            <Link href="/collection/new">Upload a new design</Link>
          </div>
        ) : (
          <ul className={styles.grid}>
            {designs.map((d) => (
              <li key={d.id}>
                <Link href={`/collection/${encodeURIComponent(d.id)}`} className={styles.card}>
                  <div
                    className={styles.tile}
                    style={{
                      backgroundImage: `url("${d.imageUrl}")`,
                      backgroundSize: d.width && d.height ? `${d.width}px ${d.height}px` : undefined,
                    }}
                    role="img"
                    aria-label={`Design ${d.number}${d.name ? `, ${d.name}` : ""}`}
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

function FilterLink({
  href,
  active,
  all,
  children,
}: {
  href: string;
  active: boolean;
  all?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${styles.filterLink} ${all ? styles.filterLinkAll : ""} ${
        active ? styles.filterLinkActive : ""
      }`}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}


function EyeIcon() {
  return (
    <svg width="28" height="20" viewBox="0 0 28 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M1.5 10C4.5 4.5 9 1.5 14 1.5S23.5 4.5 26.5 10C23.5 15.5 19 18.5 14 18.5S4.5 15.5 1.5 10Z" />
      <circle cx="14" cy="10" r="4" />
    </svg>
  );
}

