"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { logout } from "@/lib/auth-actions";
import styles from "./admin.module.css";

const NAV = [
  { href: "/collection", label: "Collection" },
  { href: "/library", label: "Library" },
  { href: "/company-colors", label: "Company Colors" },
  { href: "/color-category", label: "Color Category" },
  { href: "/accounts", label: "Accounts" },
  { href: "/sample-requests", label: "Sample Requests" },
];

/** accountInfo is streamed in from the server (name and email of the signed-in admin). */
type Props = { accountInfo: React.ReactNode };

function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <ul className={styles.navLinks}>
      {NAV.map((item) => {
        const active = !!pathname && (pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function AdminHeader({ accountInfo }: Props) {
  const [open, setOpen] = useState<"search" | "user" | null>(null);
  const navRef = useRef<HTMLElement>(null);

  // Close popovers on outside click or Escape.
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
        <Link href="/collection" aria-label="Wilton Weavers — Collection">
          <Image src="/images/logo.png" alt="Wilton Weavers" width={179} height={56} priority />
        </Link>
      </div>

      <nav className={styles.nav} ref={navRef} aria-label="Main">
        {/* The active tab depends on the URL, which on dynamic routes is only known at request time. */}
        <Suspense fallback={<NavLinks pathname={null} />}>
          <ActiveNavLinks />
        </Suspense>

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
          <Link href="/library" className={styles.iconButton} aria-label="Library">
            <FolderIcon />
          </Link>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={open === "user"}
            onClick={() => setOpen(open === "user" ? null : "user")}
          >
            <UserIcon />
          </button>
        </div>

        {open === "search" && (
          <Suspense>
            <SearchBox onDone={() => setOpen(null)} />
          </Suspense>
        )}

        {open === "user" && (
          <div className={styles.menu} role="menu">
            <div className={styles.menuHeader}>{accountInfo}</div>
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

function SearchBox({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function onSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    onDone();
    router.push(`/collection${params.size ? `?${params}` : ""}`);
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
