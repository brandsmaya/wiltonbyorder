import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import DesignViewBar from "./DesignViewBar";
import styles from "./designView.module.css";

// Full-width design pages: a slim bar with Back and the account menu instead of
// the logo and main menu. Pages call requireAdmin() themselves.
export default function DesignViewLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <DesignViewBar
        accountInfo={
          <Suspense fallback={<span>&nbsp;</span>}>
            <AccountInfo />
          </Suspense>
        }
      />
      <main className={styles.main}>{children}</main>
    </div>
  );
}

async function AccountInfo() {
  const session = await getSession();
  if (!session) return null;
  return (
    <>
      {session.name && <strong>{session.name}</strong>}
      <span>{session.email}</span>
    </>
  );
}
