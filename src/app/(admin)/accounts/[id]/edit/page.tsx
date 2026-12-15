import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAccount } from "@/lib/accounts-data";
import { requireAdmin } from "@/lib/auth";
import { listLibraries } from "@/lib/libraries-data";
import { countUserDesigns } from "@/lib/user-designs";
import AccountForm from "../../AccountForm";

export const metadata: Metadata = { title: "Edit Account · Wilton Weavers" };

export default async function EditAccountPage({ params }: PageProps<"/accounts/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const account = await getAccount(id);
  if (!account) notFound();
  const [libraries, designCount] = await Promise.all([listLibraries(), countUserDesigns(account.id)]);
  return (
    <AccountForm
      key={account.id}
      account={account}
      libraries={libraries.map(({ id, name, active }) => ({ id, name, active }))}
      designCount={designCount}
    />
  );
}
