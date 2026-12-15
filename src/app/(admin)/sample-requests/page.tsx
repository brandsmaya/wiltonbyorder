import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { countSampleRequestsByStatus, listSampleRequests } from "@/lib/sample-requests";
import { SAMPLE_STATUSES, sampleRef, sampleSizeLabel, sampleStatusLabel } from "@/lib/sample-sizes";
import Pagination from "../_components/Pagination";
import ui from "../ui.module.css";
import styles from "./samples.module.css";

export const metadata: Metadata = { title: "Sample Requests · Wilton Weavers" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function SampleRequestsPage({ searchParams }: PageProps<"/sample-requests">) {
  await requireAdmin();
  const raw = await searchParams;
  const status = typeof raw.status === "string" && SAMPLE_STATUSES.some((s) => s.id === raw.status) ? raw.status : undefined;
  const [{ requests, page, pageCount }, counts] = await Promise.all([
    listSampleRequests({ status, page: Number(raw.page) || 1 }),
    countSampleRequestsByStatus(),
  ]);
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const href = (s?: string, p?: number) => {
    const sp = new URLSearchParams();
    if (s) sp.set("status", s);
    if (p && p > 1) sp.set("page", String(p));
    return `/sample-requests${sp.size ? `?${sp}` : ""}`;
  };

  return (
    <section className={ui.page}>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>Sample Requests</h1>
      </div>

      <nav className={styles.tabs} aria-label="Filter by status">
        <Link href={href()} className={`${styles.tab} ${!status ? styles.tabActive : ""}`} aria-current={!status ? "page" : undefined}>
          All <span>{all}</span>
        </Link>
        {SAMPLE_STATUSES.map((s) => (
          <Link
            key={s.id}
            href={href(s.id)}
            className={`${styles.tab} ${status === s.id ? styles.tabActive : ""}`}
            aria-current={status === s.id ? "page" : undefined}
          >
            {s.label} <span>{counts[s.id] ?? 0}</span>
          </Link>
        ))}
      </nav>

      {requests.length === 0 ? (
        <div className={ui.empty}>
          {status ? `No ${sampleStatusLabel(status).toLowerCase()} requests.` : "No sample requests yet. They appear here when a customer orders a sample."}
        </div>
      ) : (
        <ul className={styles.list}>
          {requests.map((r) => (
            <li key={r.id}>
              <Link href={`/sample-requests/${r.id}`} className={`${styles.row} ${r.status === "new" ? styles.rowNew : ""}`}>
                <span
                  className={styles.thumb}
                  style={{
                    backgroundImage: `url("${r.imageUrl}")`,
                    backgroundSize: r.width && r.height ? `${r.width / 2}px ${r.height / 2}px` : undefined,
                  }}
                  aria-hidden="true"
                />
                <span className={styles.main}>
                  <strong>{r.designNumber || r.designName}</strong>
                  <span>
                    {r.designNumber && r.designName !== r.designNumber ? `${r.designName} · ` : ""}
                    {r.sourceKind === "library" ? "customer's own design" : "collection design"}
                  </span>
                </span>
                <span className={styles.customer}>
                  <strong>{r.customerName}</strong>
                  <span>{r.customerEmail}</span>
                </span>
                <span className={styles.size}>{sampleSizeLabel(r.size)}</span>
                <span className={styles.meta}>
                  <span className={`${styles.status} ${styles[`status_${r.status}`]}`}>{sampleStatusLabel(r.status)}</span>
                  <time dateTime={r.createdAt}>{dateFmt.format(new Date(r.createdAt))}</time>
                  <span className={styles.ref}>{sampleRef(r.id)}</span>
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
