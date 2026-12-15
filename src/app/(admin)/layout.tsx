import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import AdminHeader from "./AdminHeader";
import styles from "./admin.module.css";

// The header and nav are static so they show instantly. Anything that reads the
// session streams in behind <Suspense>. Each admin page calls requireAdmin()
// itself, so the role check runs on every request.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <AdminHeader
        accountInfo={
          <Suspense fallback={<span>&nbsp;</span>}>
            <AccountInfo />
          </Suspense>
        }
      />
      <div className={styles.main}>{children}</div>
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
