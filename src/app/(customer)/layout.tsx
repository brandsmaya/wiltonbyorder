import Image from "next/image";
import { Suspense } from "react";
import { currentCustomer } from "@/lib/customer";
import { logoUrl } from "@/lib/logo";
import CustomerHeader from "./CustomerHeader";
import shell from "../(admin)/admin.module.css";
import styles from "./customer.module.css";

// Customer pages: their logo (or Wilton's), Collection, search, My Library and
// the account menu. Each page calls requireCustomer() itself.
export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={shell.shell}>
      <CustomerHeader
        logo={
          <Suspense fallback={<span className={styles.logoPlaceholder} />}>
            <Logo />
          </Suspense>
        }
        accountInfo={
          <Suspense fallback={<span>&nbsp;</span>}>
            <AccountInfo />
          </Suspense>
        }
      />
      <div className={shell.main}>{children}</div>
    </div>
  );
}

async function Logo() {
  const customer = await currentCustomer();
  if (customer?.logoVersion) {
    return (
      // A small uploaded PNG served from our API; next/image would add nothing here.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logoUrl(customer.id, customer.logoVersion)}
        alt={customer.name}
        width={customer.logoWidth}
        height={customer.logoHeight}
        className={styles.customerLogo}
      />
    );
  }
  return <Image src="/images/logo.png" alt="Wilton Weavers" width={179} height={56} priority />;
}

async function AccountInfo() {
  const customer = await currentCustomer();
  if (!customer) return null;
  return (
    <>
      <strong>{customer.name}</strong>
      <span>{customer.email}</span>
    </>
  );
}
