"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/lib/auth-actions";
import { backUrlFor } from "@/lib/collection-return";
import styles from "./designView.module.css";

/** Fired on window when Back is pressed; call preventDefault() to handle it yourself. */
export const DESIGN_VIEW_BACK = "designview:back";

export default function DesignViewBar({ accountInfo }: { accountInfo: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function goBack() {
    // A view on top of the design (e.g. Interior View) can take Back to close itself.
    const ev = new Event(DESIGN_VIEW_BACK, { cancelable: true });
    if (!window.dispatchEvent(ev)) return;
    // Back to the list (filter, search, page) this design was opened from.
    router.push(backUrlFor(window.location.pathname));
  }

  return (
    <header className={styles.bar} ref={ref}>
      <button type="button" className={styles.back} onClick={goBack}>
        <BackIcon /> Back
      </button>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <UserIcon />
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <div className={styles.menuHeader}>{accountInfo}</div>
          <form action={logout}>
            <button type="submit" className={styles.menuItem} role="menuitem">
              Sign out
            </button>
          </form>
        </div>
      )}
    </header>
  );
}

function BackIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="14" cy="14" r="12.5" />
      <path d="M20 14H8.5M13 9.5 8.5 14l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" />
      <circle cx="12" cy="9.5" r="3.5" />
      <path d="M5.5 19.5c1.3-2.6 3.7-4 6.5-4s5.2 1.4 6.5 4" strokeLinecap="round" />
    </svg>
  );
}
