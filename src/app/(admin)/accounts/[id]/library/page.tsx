import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/accounts-data";
import { requireAdmin } from "@/lib/auth";
import { listUserDesigns } from "@/lib/user-designs";
import Pagination from "../../../_components/Pagination";
import RememberCollectionUrl from "../../../collection/RememberCollectionUrl";
import UserDesignGrid from "../../../../_shared/UserDesignGrid";
import grid from "../../../collection/collection.module.css";
import styles from "../../../../(customer)/customer.module.css";

export const metadata: Metadata = { title: "User Library · Wilton Weavers" };

/** An admin's view of a customer's own library. These designs are never in the admin Collection. */
export default async function UserLibraryPage({ params, searchParams }: PageProps<"/accounts/[id]/library">) {
  await requireAdmin();
  const { id } = await params;
  const account = await getAccount(id);
  if (!account) notFound();
  const pageParam = Number((await searchParams).page) || 1;
  const { designs, total, page, pageCount } = await listUserDesigns(account.id, { page: pageParam });

  return (
    <section className={styles.libraryContent}>
      <RememberCollectionUrl />
      <Link href={`/accounts/${account.id}/edit`} className={styles.backLink}>
        ← {account.name}
      </Link>
      <div className={grid.toolbar}>
        <div>
          <h1 className={grid.title}>{account.name}&rsquo;s Library</h1>
          <p className={grid.subtitle}>
            {total} saved design{total === 1 ? "" : "s"} · {account.email}
          </p>
        </div>
      </div>

      {designs.length === 0 ? (
        <div className={grid.empty}>{account.name} hasn&rsquo;t saved any designs yet.</div>
      ) : (
        <UserDesignGrid designs={designs} hrefFor={(d) => `/accounts/${account.id}/library/${d}`} />
      )}

      {pageCount > 1 && (
        <Pagination
          page={page}
          pageCount={pageCount}
          hrefForPage={(p) => `/accounts/${account.id}/library${p > 1 ? `?page=${p}` : ""}`}
        />
      )}
    </section>
  );
}
