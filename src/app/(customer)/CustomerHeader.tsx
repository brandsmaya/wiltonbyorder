"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { logout } from "@/lib/auth-actions";
import styles from "../(admin)/admin.module.css";
import own from "./customer.module.css";

type Props = {
  /** The customer's logo, or Wilton's (streamed from the server). */
  logo: React.ReactNode;
  /** Name and email of the signed-in customer (streamed from the server). */
  accountInfo: React.ReactNode;
};

export default function CustomerHeader({ logo, accountInfo }: Props) {
  const [open, setOpen] = useState<"search" | "user" | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header>
      <div className={styles.brand}>
        <Link href="/" aria-label="Collection">
          {logo}
        </Link>
      </div>

      <nav className={styles.nav} ref={navRef} aria-label="Main">
        {/* What is highlighted depends on the URL, only known at request time. */}
        <Suspense fallback={<NavParts pathname={null} open={open} setOpen={setOpen} />}>
          <ActiveNavParts open={open} setOpen={setOpen} />
        </Suspense>

        {open === "search" && (
          <Suspense>
            <SearchBox onDone={() => setOpen(null)} />
          </Suspense>
        )}

        {open === "user" && (
          <div className={styles.menu} role="menu">
            <div className={styles.menuHeader}>{accountInfo}</div>
            <Link href="/my-account" className={own.menuLink} role="menuitem" onClick={() => setOpen(null)}>
              My Account
            </Link>
            <Link href="/my-library" className={own.menuLink} role="menuitem" onClick={() => setOpen(null)}>
              My Library
            </Link>
            <Link href="/my-library/samples" className={`${own.menuLink} ${own.menuSubLink}`} role="menuitem" onClick={() => setOpen(null)}>
              Sample Requests
            </Link>
            <form action={logout}>
              <button type="submit" className={styles.menuItem} role="menuitem">
                Sign out
              </button>
            </form>
          </div>
        )}
      </nav>
    </header>
  );
}

type PartsProps = {
  open: "search" | "user" | null;
  setOpen: (v: "search" | "user" | null) => void;
};

function ActiveNavParts(props: PartsProps) {
  return <NavParts pathname={usePathname()} {...props} />;
}

function NavParts({ pathname, open, setOpen }: PartsProps & { pathname: string | null }) {
  const onCollection = pathname === "/";
  const onLibrary = !!pathname?.startsWith("/my-library");
  const onAccount = !!pathname?.startsWith("/my-account");
  return (
    <>
      <ul className={styles.navLinks}>
        <li>
          <Link
            href="/"
            className={`${styles.navLink} ${onCollection ? styles.navLinkActive : ""}`}
            aria-current={onCollection ? "page" : undefined}
          >
            Collection
          </Link>
        </li>
      </ul>

      <div className={styles.navActions}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Search designs"
          aria-expanded={open === "search"}
          onClick={() => setOpen(open === "search" ? null : "search")}
        >
          <SearchIcon />
        </button>
        <Link
          href="/my-library"
          className={`${styles.iconButton} ${onLibrary ? own.iconActive : ""}`}
          aria-label="My Library"
          title="My Library"
          aria-current={onLibrary ? "page" : undefined}
        >
          <FolderIcon />
        </Link>
        <button
          type="button"
          className={`${styles.iconButton} ${onAccount ? own.iconActive : ""}`}
          aria-label="Account menu"
          aria-haspopup="menu"
          aria-expanded={open === "user"}
          onClick={() => setOpen(open === "user" ? null : "user")}
        >
          <UserIcon />
        </button>
      </div>
    </>
  );
}

function SearchBox({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function onSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    onDone();
    router.push(`/${params.size ? `?${params}` : ""}`);
  }

  return (
    <form className={styles.searchForm} role="search" onSubmit={onSearch}>
      <input
        className={styles.searchInput}
        name="q"
        type="search"
        placeholder="Search by design number"
        defaultValue={searchParams.get("q") ?? ""}
        aria-label="Search by design number"
        autoFocus
      />
      <button type="submit" className={styles.searchSubmit}>
        Search
      </button>
    </form>
  );
}

function SearchIcon() {
  return (
    <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="8" />
      <path d="M16.5 16.5 22 22" strokeLinecap="round" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M2.5 6.5a1.5 1.5 0 0 1 1.5-1.5h5l2 2.5h9a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5Z" strokeLinejoin="round" />
      <path d="M2.5 10h19" />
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
