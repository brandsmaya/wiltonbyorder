"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { ColorCategoryItem } from "@/lib/colors-data";
import styles from "./colors.module.css";

/** Search by name or TCX code, plus a category filter. Results update as you type. */
export default function ColorSearch({ categories }: { categories: ColorCategoryItem[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const category = params.get("category") ?? "";

  function go(next: { q?: string; category?: string }) {
    const sp = new URLSearchParams();
    const nq = (next.q ?? q).trim();
    const nc = next.category ?? category;
    if (nq) sp.set("q", nq);
    if (nc) sp.set("category", nc);
    // A new search always starts on page 1.
    startTransition(() => router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <form
      className={styles.search}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        go({});
      }}
    >
      <div className={styles.searchField}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="7.5" />
          <path d="M16 16l5 5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          name="q"
          value={q}
          onChange={(e) => {
            const v = e.target.value;
            setQ(v);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => go({ q: v }), 300);
          }}
          placeholder="Search by name or TCX code, e.g. Copper or 16-1325"
          aria-label="Search colours by name or TCX code"
          autoComplete="off"
          maxLength={100}
        />
        {q && (
          <button
            type="button"
            className={styles.clear}
            aria-label="Clear search"
            onClick={() => {
              setQ("");
              clearTimeout(timer.current);
              go({ q: "" });
            }}
          >
            ×
          </button>
        )}
      </div>
      <select
        className={styles.categorySelect}
        value={category}
        onChange={(e) => go({ category: e.target.value })}
        aria-label="Filter by category"
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      {pending && (
        <span className={styles.searching} role="status">
          Searching…
        </span>
      )}
    </form>
  );
}
