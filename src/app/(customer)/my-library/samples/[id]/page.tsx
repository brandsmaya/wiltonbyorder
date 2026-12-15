import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/customer";
import { getSampleRequest, sampleSourceHref } from "@/lib/sample-requests";
import { CUSTOMER_STATUS, sampleRef, sampleSizeLabel } from "@/lib/sample-sizes";
import samples from "../../../../(admin)/sample-requests/samples.module.css";
import styles from "../../../customer.module.css";

export const metadata: Metadata = { title: "Sample Request · Wilton Weavers" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short" });

const STEPS = ["new", "in_progress", "dispatched"] as const;

export default async function MySampleRequestPage({ params }: PageProps<"/my-library/samples/[id]">) {
  const customer = await requireCustomer();
  const r = await getSampleRequest((await params).id, customer.id);
  if (!r) notFound();
  const sourceHref = await sampleSourceHref(r, customer);
  const cancelled = r.status === "cancelled";
  const reached = cancelled ? -1 : STEPS.indexOf(r.status as (typeof STEPS)[number]);
  const changed = r.updatedAt !== r.createdAt;

  return (
    <section className={styles.libraryContent}>
      <Link href="/my-library/samples" className={samples.back}>
        ← Sample Requests
      </Link>
      <h1 className={styles.sampleTitle}>Sample Request {sampleRef(r.id)}</h1>

      <div className={`${styles.statusCard} ${cancelled ? styles.statusCardCancelled : ""}`} role="status">
        {cancelled ? (
          <p className={styles.statusHeadline}>
            <span className={`${samples.status} ${samples.status_cancelled}`}>Cancelled</span>
          </p>
        ) : (
          <ol className={styles.tracker} aria-label="Progress">
            {STEPS.map((s, i) => (
              <li
                key={s}
                className={`${i <= reached ? styles.stepDone : ""} ${i === reached ? styles.stepCurrent : ""}`}
                aria-current={i === reached ? "step" : undefined}
              >
                <span className={styles.stepDot} aria-hidden="true">
                  {i < reached || (i === reached && s === "dispatched") ? "✓" : i + 1}
                </span>
                <span className={styles.stepLabel}>{CUSTOMER_STATUS[s].label}</span>
              </li>
            ))}
          </ol>
        )}
        <p className={styles.statusText}>
          {CUSTOMER_STATUS[r.status].text}
          {changed && <> Last updated {dateFmt.format(new Date(r.updatedAt))}.</>}
        </p>
      </div>

      <div className={samples.detail}>
        <div
          className={samples.preview}
          role="img"
          aria-label={`Design ${r.designNumber || r.designName} in the requested colours`}
          style={{
            backgroundImage: `url("${r.imageUrl}")`,
            backgroundSize: r.width && r.height ? `${r.width}px ${r.height}px` : undefined,
          }}
        />

        <div className={samples.info}>
          <h2 className={samples.h2} style={{ marginTop: 0 }}>
            Request
          </h2>
          <dl className={samples.dl}>
            <dt>Sample size</dt>
            <dd className={samples.big}>{sampleSizeLabel(r.size)}</dd>
            <dt>Ordered</dt>
            <dd>{dateFmt.format(new Date(r.createdAt))}</dd>
            <dt>Reference</dt>
            <dd className={samples.ref}>{sampleRef(r.id)}</dd>
          </dl>

          <h2 className={samples.h2}>Product Specifications</h2>
          <dl className={samples.dl}>
            <dt>Design Name</dt>
            <dd>{r.designName}</dd>
            <dt>Design Number</dt>
            <dd>{r.designNumber || "—"}</dd>
            <dt>Ordered from</dt>
            <dd>
              {r.sourceKind === "library" ? "My Library" : "Collection"}
              {sourceHref ? (
                <>
                  {" · "}
                  <Link href={sourceHref}>Open design</Link>
                </>
              ) : (
                <span className={styles.muted}> · no longer available</span>
              )}
            </dd>
            {r.picks && (
              <>
                <dt>Picks/MTR</dt>
                <dd>{r.picks}</dd>
              </>
            )}
            <dt>Repeat Size</dt>
            <dd>{r.repeatSize || "—"}</dd>
          </dl>

          <h2 className={samples.h2}>Colours</h2>
          <table className={samples.colors}>
            <thead>
              <tr>
                <th scope="col">Colour</th>
                <th scope="col">Code</th>
              </tr>
            </thead>
            <tbody>
              {r.colors.map((c) => (
                <tr key={c.original}>
                  <td>
                    <span className={samples.swatch} style={{ background: c.hex }} aria-hidden="true" />
                    {c.name}
                  </td>
                  <td>{c.code || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={samples.note}>
            Questions about this sample? Email{" "}
            <a href={`mailto:support@wilton.in?subject=${encodeURIComponent(`Sample request ${sampleRef(r.id)}`)}`}>support@wilton.in</a> and
            quote {sampleRef(r.id)}.
          </p>
        </div>
      </div>
    </section>
  );
}
