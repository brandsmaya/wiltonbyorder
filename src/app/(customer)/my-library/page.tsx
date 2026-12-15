import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/customer";
import { countSampleRequestsByStatus } from "@/lib/sample-requests";
import { listUserDesigns } from "@/lib/user-designs";
import LibraryTabs from "./LibraryTabs";
import RememberCollectionUrl from "../../(admin)/collection/RememberCollectionUrl";
import Pagination from "../../(admin)/_components/Pagination";
import UserDesignGrid from "../../_shared/UserDesignGrid";
import grid from "../../(admin)/collection/collection.module.css";
import styles from "../customer.module.css";

export const metadata: Metadata = { title: "My Library · Wilton Weavers" };

export default async function MyLibraryPage({ searchParams }: PageProps<"/my-library">) {
  const customer = await requireCustomer();
  const pageParam = Number((await searchParams).page) || 1;
  const [{ designs, total, page, pageCount }, sampleCounts] = await Promise.all([
    listUserDesigns(customer.id, { page: pageParam }),
    countSampleRequestsByStatus(customer.id),
  ]);
  const sampleCount = Object.values(sampleCounts).reduce((a, b) => a + b, 0);

  return (
    <section className={styles.libraryContent}>
      <RememberCollectionUrl />
      <div className={grid.toolbar}>
        <div>
          <h1 className={grid.title}>My Library</h1>
          <p className={grid.subtitle}>
            {total} saved design{total === 1 ? "" : "s"} · only you and Wilton Weavers can see these
          </p>
        </div>
      </div>
      <LibraryTabs current="designs" sampleCount={sampleCount} />

      {designs.length === 0 ? (
        <div className={grid.empty}>
          You haven&rsquo;t saved any designs yet.
          <br />
          Open a design in the <Link href="/">Collection</Link>, change its colours and choose Save to My Library.
        </div>
      ) : (
        <UserDesignGrid designs={designs} hrefFor={(id) => `/my-library/${id}`} />
      )}

      {pageCount > 1 && (
        <Pagination page={page} pageCount={pageCount} hrefForPage={(p) => `/my-library${p > 1 ? `?page=${p}` : ""}`} />
      )}
    </section>
  );
}
