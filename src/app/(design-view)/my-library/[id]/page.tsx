import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/customer";
import { getUserDesign } from "@/lib/user-designs";
import CustomerDesignEditor from "../../_customer/CustomerDesignEditor";
import { pickerData } from "../../_customer/pickerData";

export const metadata: Metadata = { title: "My Library · Wilton Weavers" };

/** One of the customer's own designs. */
export default async function MyDesignPage({ params, searchParams }: PageProps<"/my-library/[id]">) {
  const customer = await requireCustomer();
  const design = await getUserDesign((await params).id, customer.id);
  if (!design) notFound();
  const justSaved = (await searchParams).saved === "1";

  const data = await pickerData(design.colors.map((c) => c.colorId));
  return (
    <CustomerDesignEditor
      key={design.id}
      mode="mine"
      design={{ ...design, number: design.sourceNumber, renderUrl: design.imageUrl }}
      notice={justSaved ? `Saved to My Library as “${design.name}”.` : undefined}
      {...data}
    />
  );
}
