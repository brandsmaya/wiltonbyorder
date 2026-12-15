import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getSampleRequest } from "@/lib/sample-requests";
import { sampleRef, sampleSizeLabel } from "@/lib/sample-sizes";
import { getAccount } from "@/lib/accounts-data";
import ui from "../../ui.module.css";
import styles from "../samples.module.css";
import StatusControls from "./StatusControls";

export const metadata: Metadata = { title: "Sample Request · Wilton Weavers" };

const dateFmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short" });

export default async function SampleRequestPage({ params }: PageProps<"/sample-requests/[id]">) {
  await requireAdmin();
  const r = await getSampleRequest((await params).id);
  if (!r) notFound();
  const account = await getAccount(r.customerId);

  return (
    <section className={ui.page}>
      <Link href="/sample-requests" className={styles.back}>
        ← Sample Requests
      </Link>
      <div className={ui.pageHeader}>
        <h1 className={ui.pageTitle}>
          Sample Request {sampleRef(r.id)}
        </h1>
      </div>

      <div className={styles.detail}>
        <div
          className={styles.preview}
          role="img"
          aria-label={`Design ${r.designNumber || r.designName} in the requested colours`}
          style={{
            backgroundImage: `url("${r.imageUrl}")`,
            backgroundSize: r.width && r.height ? `${r.width}px ${r.height}px` : undefined,
          }}
        />

        <div className={styles.info}>
          <StatusControls id={r.id} status={r.status} />

          <h2 className={styles.h2}>Request</h2>
          <dl className={styles.dl}>
            <dt>Sample size</dt>
            <dd className={styles.big}>{sampleSizeLabel(r.size)}</dd>
            <dt>Requested</dt>
            <dd>{dateFmt.format(new Date(r.createdAt))}</dd>
            <dt>Customer</dt>
            <dd>
              {account ? <Link href={`/accounts/${account.id}/edit`}>{r.customerName}</Link> : `${r.customerName} (account deleted)`}
              <br />
              <a href={`mailto:${r.customerEmail}?subject=${encodeURIComponent(`Sample request ${sampleRef(r.id)}`)}`}>{r.customerEmail}</a>
            </dd>
          </dl>

          <h2 className={styles.h2}>Product Specifications</h2>
          <dl className={styles.dl}>
            <dt>Design Name</dt>
            <dd>{r.designName}</dd>
            <dt>Design Number</dt>
            <dd>
              {r.sourceKind === "collection" && r.sourceDesignId ? (
                <Link href={`/collection/${r.sourceDesignId}`}>{r.designNumber || "—"}</Link>
              ) : (
                r.designNumber || "—"
              )}
            </dd>
            <dt>Ordered from</dt>
            <dd>
              {r.sourceKind === "library" && r.sourceUserDesignId && account ? (
                <Link href={`/accounts/${account.id}/library/${r.sourceUserDesignId}`}>Customer&rsquo;s own design</Link>
              ) : r.sourceKind === "library" ? (
                "Customer's own design"
              ) : (
                "Collection (colours customised on the page)"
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

          <h2 className={styles.h2}>Colours</h2>
          <table className={styles.colors}>
            <thead>
              <tr>
                <th scope="col">Colour</th>
                <th scope="col">Code</th>
                <th scope="col">Hex</th>
                <th scope="col">In file</th>
              </tr>
            </thead>
            <tbody>
              {r.colors.map((c) => (
                <tr key={c.original}>
                  <td>
                    <span className={styles.swatch} style={{ background: c.hex }} aria-hidden="true" />
                    {c.name}
                  </td>
                  <td>{c.code || "—"}</td>
                  <td>{c.hex}</td>
                  <td>
                    <span className={styles.swatchSmall} style={{ background: c.original }} aria-hidden="true" />
                    {c.original}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.note}>Colours are recorded as they were when the customer ordered, even if they change later.</p>
        </div>
      </div>
    </section>
  );
}
