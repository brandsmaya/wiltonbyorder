import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { customerCanSeeDesign, requireCustomer } from "@/lib/customer";
import { getDesign } from "@/lib/designs";
import CustomerDesignEditor from "../../_customer/CustomerDesignEditor";
import { pickerData } from "../../_customer/pickerData";

export async function generateMetadata({ params }: PageProps<"/designs/[id]">): Promise<Metadata> {
  await connection();
  const design = await getDesign((await params).id);
  return { title: design ? `${design.number} · Wilton Weavers` : "Design · Wilton Weavers" };
}

/** A collection design, opened by a customer: change its colours and save a copy to My Library. */
export default async function CustomerDesignPage({ params }: PageProps<"/designs/[id]">) {
  const customer = await requireCustomer();
  const design = await getDesign((await params).id);
  // Designs outside the customer's libraries don't exist as far as they can tell.
  if (!design || !design.active || !customerCanSeeDesign(customer, design)) notFound();

  const data = await pickerData(design.colors.map((c) => c.colorId));
  return (
    <CustomerDesignEditor
      key={design.id}
      mode="collection"
      design={design}
      {...data}
    />
  );
}
