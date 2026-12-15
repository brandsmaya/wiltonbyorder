"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { CategoryOption, ColorOption } from "./designClient";
import styles from "./designEditor.module.css";

/** Category circles, search and the grid of company colours. */
export function ColorPicker({
  colors,
  categories,
  selectedId,
  onPick,
  disabled,
}: {
  colors: ColorOption[];
  categories: CategoryOption[];
  selectedId: string | null;
  onPick: (id: string) => void;
  disabled?: boolean;
}) {
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const visibleColors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return colors.filter(
      (c) =>
        (!category || c.categoryIds.includes(category)) &&
        (!q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.hex.toLowerCase().includes(q))
    );
  }, [colors, category, query]);

  if (colors.length === 0) {
    return (
      <p className={styles.notice}>
        There are no company colours yet. <Link href="/company-colors/new">Add company colours</Link> first.
      </p>
    );
  }

  return (
    <>
        {categories.length > 0 && (
          <div className={styles.categoryBar} role="group" aria-label="Filter colours by category">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`${styles.categoryDot} ${category === c.id ? styles.categoryDotActive : ""}`}
                style={{ background: c.hex }}
                aria-pressed={category === c.id}
                aria-label={c.name}
                title={c.name}
                onClick={() => setCategory((cur) => (cur === c.id ? null : c.id))}
              />
            ))}
          </div>
        )}
        <div className={styles.searchRow}>
          <input
            type="search"
            className={styles.search}
            placeholder="Search color . . ."
            aria-label="Search company colours by name or Pantone code"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <SearchIcon />
        </div>
        {category && (
          <p className={styles.filterNote}>
            Showing {categories.find((c) => c.id === category)?.name}.{" "}
            <button type="button" className={styles.linkButton} onClick={() => setCategory(null)}>
              Show all
            </button>
          </p>
        )}
        <ul className={styles.colorGrid} aria-label="Company colours">
          {visibleColors.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={`${styles.colorOption} ${selectedId === c.id ? styles.colorOptionActive : ""}`}
                onClick={() => onPick(c.id)}
                  disabled={disabled}
                aria-pressed={selectedId === c.id}
                aria-label={`${c.name} ${c.code}`}
              >
                <span className={styles.colorSwatch} style={{ background: c.hex }} />
                <span className={styles.colorName}>{c.name}</span>
                <span className={styles.colorCode}>{c.code}</span>
              </button>
            </li>
          ))}
          {visibleColors.length === 0 && <li className={styles.noResults}>No colours match.</li>}
        </ul>
    </>
  );
}

export function TextInput({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <div>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        className={styles.input}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error && (
        <p id={`${id}-err`} className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}

export function Dropzone({ onFile, error }: { onFile: (f: File) => void; error: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      className={`${styles.dropzone} ${over ? styles.dropzoneOver : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
    >
      <CloudIcon />
      <p className={styles.dropText}>
        <button type="button" className={styles.clickHere} onClick={() => input.current?.click()}>
          Click here
        </button>{" "}
        to upload or drag and drop
      </p>
      <p className={styles.supports}>Supports: SVG, PNG</p>
      <p className={styles.tip}>Upload an SVG vector file for an accurate result.</p>
      {error && (
        <p className={styles.uploadError} role="alert">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept=".svg,.png,image/svg+xml,image/png"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </div>
  );
}

export function ProgressRing({ value }: { value: number }) {
  const r = 32;
  const c = 2 * Math.PI * r;
  return (
    <div className={styles.ring}>
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={r} fill="none" stroke="#ece3db" strokeWidth="5" />
        <circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
          transform="rotate(-90 38 38)"
          style={{ transition: "stroke-dashoffset 0.2s" }}
        />
      </svg>
      <span className={styles.ringLabel}>{Math.round(value)}%</span>
    </div>
  );
}

export function CloudIcon() {
  return (
    <svg width="72" height="58" viewBox="0 0 72 58" fill="none" stroke="#555" strokeWidth="1.6" aria-hidden="true">
      <path d="M22 50H16C8.8 50 3 44.2 3 37c0-6.6 4.9-12 11.3-12.9C15.6 12.8 25.1 4 36.5 4 46.6 4 55 11 57.2 20.4 64.3 21.4 69 27.3 69 34.5 69 42.5 62.5 50 54.5 50H50" />
      <path d="M36 56V26M26 36l10-10 10 10" />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg className={styles.searchIcon} width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="#444" strokeWidth="1.6" aria-hidden="true">
      <circle cx="11.5" cy="11.5" r="9.5" />
      <path d="M18.5 18.5 25 25" />
    </svg>
  );
}
