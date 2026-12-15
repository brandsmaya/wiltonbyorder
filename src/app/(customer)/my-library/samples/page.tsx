import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/customer";
import { countSampleRequestsByStatus, listSampleRequests } from "@/lib/sample-requests";
import { CUSTOMER_STATUS, SAMPLE_STATUSES, sampleRef, sampleSizeLabel } from "@/lib/sample-sizes";
import Pagination from "../../../(admin)/_components/Pagination";
import RememberCollectionUrl from "../../../(admin)/collection/RememberCollectionUrl";
import grid from "../../../(admin)/collection/collection.module.css";
import samples from "../../../(admin)/sample-requests/samples.module.css";
import styles from "../../customer.module.css";
import LibraryTabs from "../LibraryTabs";

export const metadata: Metadata = { title: "Sample Requests · Wilton Weavers" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function MySamplesPage({ searchParams }: PageProps<"/my-library/samples">) {
  const customer = await requireCustomer();
  const raw = await searchParams;
  const status = typeof raw.status === "string" && SAMPLE_STATUSES.some((s) => s.id === raw.status) ? raw.status : undefined;
  const [{ requests, page, pageCount }, counts] = await Promise.all([
    listSampleRequests({ customerId: customer.id, status, page: Number(raw.page) || 1 }),
    countSampleRequestsByStatus(customer.id),
  ]);
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const href = (s?: string, p?: number) => {
    const sp = new URLSearchParams();
    if (s) sp.set("status", s);
    if (p && p > 1) sp.set("page", String(p));
    return `/my-library/samples${sp.size ? `?${sp}` : ""}`;
  };

  return (
    <section className={styles.libraryContent}>
      <RememberCollectionUrl />
      <div className={grid.toolbar}>
        <div>
          <h1 className={grid.title}>My Library</h1>
          <p className={grid.subtitle}>
            {all} sample request{all === 1 ? "" : "s"} · the status updates as Wilton Weavers works on them
          </p>
        </div>
      </div>
      <LibraryTabs current="samples" sampleCount={all} />

      {all > 0 && (
        <nav className={samples.tabs} aria-label="Filter by status">
          <Link href={href()} className={`${samples.tab} ${!status ? samples.tabActive : ""}`} aria-current={!status ? "page" : undefined}>
            All <span>{all}</span>
          </Link>
          {SAMPLE_STATUSES.filter((s) => counts[s.id] || status === s.id).map((s) => (
            <Link
              key={s.id}
              href={href(s.id)}
              className={`${samples.tab} ${status === s.id ? samples.tabActive : ""}`}
              aria-current={status === s.id ? "page" : undefined}
            >
              {CUSTOMER_STATUS[s.id].label} <span>{counts[s.id] ?? 0}</span>
            </Link>
          ))}
        </nav>
      )}

      {requests.length === 0 ? (
        <div className={grid.empty}>
          {status ? (
            <>No {CUSTOMER_STATUS[status as keyof typeof CUSTOMER_STATUS].label.toLowerCase()} requests.</>
          ) : (
            <>
              You haven&rsquo;t ordered any samples yet.
              <br />
              Open a design, choose Order Sample, pick a size and Submit. Your requests and their status appear here.
            </>
          )}
        </div>
      ) : (
        <ul className={samples.list}>
          {requests.map((r) => (
            <li key={r.id}>
              <Link href={`/my-library/samples/${r.id}`} className={`${samples.row} ${styles.sampleRow}`}>
                <span
                  className={samples.thumb}
                  style={{
                    backgroundImage: `url("${r.imageUrl}")`,
                    backgroundSize: r.width && r.height ? `${r.width / 2}px ${r.height / 2}px` : undefined,
                  }}
                  aria-hidden="true"
                />
                <span className={samples.main}>
                  <strong>{r.sourceKind === "library" ? r.designName : r.designNumber || r.designName}</strong>
                  <span>
                    {r.sourceKind === "library" ? `My Library${r.designNumber ? ` · based on ${r.designNumber}` : ""}` : "Collection"} ·{" "}
                    {r.colors.length} colour{r.colors.length === 1 ? "" : "s"}
                  </span>
                </span>
                <span className={samples.size}>{sampleSizeLabel(r.size)}</span>
                <span className={samples.meta}>
                  <span className={`${samples.status} ${samples[`status_${r.status}`]}`}>{CUSTOMER_STATUS[r.status].label}</span>
                  <time dateTime={r.createdAt}>Ordered {dateFmt.format(new Date(r.createdAt))}</time>
                  <span className={samples.ref}>{sampleRef(r.id)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && <Pagination page={page} pageCount={pageCount} hrefForPage={(p) => href(status, p)} />}
    </section>
  );
}
