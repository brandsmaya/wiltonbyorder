import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/accounts-data";
import { requireAdmin } from "@/lib/auth";
import { getUserDesign } from "@/lib/user-designs";
import CustomerDesignEditor from "../../../../_customer/CustomerDesignEditor";
import { pickerData } from "../../../../_customer/pickerData";

export const metadata: Metadata = { title: "User Library · Wilton Weavers" };

/** An admin looking at one design in a customer's library (read only). */
export default async function UserDesignViewPage({ params }: PageProps<"/accounts/[id]/library/[designId]">) {
  await requireAdmin();
  const { id, designId } = await params;
  const [account, design] = await Promise.all([getAccount(id), getUserDesign(designId, id)]);
  if (!account || !design) notFound();

  const data = await pickerData(design.colors.map((c) => c.colorId));
  return (
    <CustomerDesignEditor
      key={design.id}
      mode="view"
      ownerName={account.name}
      design={{ ...design, number: design.sourceNumber, renderUrl: design.imageUrl }}
      {...data}
    />
  );
}
