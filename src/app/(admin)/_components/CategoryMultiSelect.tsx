"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "./icons";
import ui from "../ui.module.css";

export type CategoryOption = { id: string; name: string; hex?: string; active: boolean };

type Props = {
  label: string;
  name: string;
  options: CategoryOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
  placeholder?: string;
  emptyText?: string;
};

/**
 * Searchable multi-select shown as chips. Inactive categories can't be newly
 * picked, but stay listed if the colour already has them.
 */
export default function CategoryMultiSelect({
  label,
  name,
  options,
  value,
  onChange,
  error,
  placeholder = "Select categories",
  emptyText = "No colour categories yet. Add them under Color Category.",
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const listId = `${uid}-list`;

  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);
  const selected = value.map((id) => byId.get(id)).filter(Boolean) as CategoryOption[];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return options.filter(
      (o) => (o.active || value.includes(o.id)) && (!q || o.name.toLowerCase().includes(q))
    );
  }, [options, query, value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
    setQuery("");
    inputRef.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => Math.min(i + 1, visible.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (open && visible[activeIndex]) {
        e.preventDefault();
        toggle(visible[activeIndex].id);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className={ui.field}>
      <label htmlFor={`${uid}-input`} className={ui.label}>
        {label}
      </label>
      <div className={ui.multi} ref={rootRef}>
        {value.map((id) => (
          <input key={id} type="hidden" name={name} value={id} />
        ))}
        <div
          className={`${ui.multiControl} ${open ? ui.multiControlOpen : ""}`}
          style={error ? { borderColor: "var(--color-error)" } : undefined}
          onClick={() => {
            setOpen(true);
            inputRef.current?.focus();
          }}
        >
          {selected.map((o) => (
            <span key={o.id} className={ui.chip}>
              {o.hex && <span className={ui.chipSwatch} style={{ background: o.hex }} aria-hidden="true" />}
              {o.name}
              <button
                type="button"
                className={ui.chipRemove}
                aria-label={`Remove ${o.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(o.id);
                }}
              >
                <CloseIcon />
              </button>
            </span>
          ))}
          <input
            ref={inputRef}
            id={`${uid}-input`}
            className={ui.multiSearch}
            value={query}
            placeholder={selected.length ? "" : placeholder}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            autoComplete="off"
          />
        </div>
        <button
          type="button"
          className={ui.multiCaret}
          aria-label={open ? "Close list" : "Open list"}
          onClick={() => setOpen((o) => !o)}
          tabIndex={-1}
        >
          <ChevronDownIcon />
        </button>

        {open && (
          <ul className={ui.multiList} id={listId} role="listbox" aria-multiselectable="true">
            {visible.length === 0 ? (
              <li className={ui.multiEmpty}>
                {options.length === 0 ? emptyText : "No matches."}
              </li>
            ) : (
              visible.map((o, i) => {
                const isSelected = value.includes(o.id);
                return (
                  <li
                    key={o.id}
                    role="option"
                    aria-selected={isSelected}
                    className={`${ui.multiOption} ${i === activeIndex ? ui.multiOptionActive : ""} ${
                      isSelected ? ui.multiOptionSelected : ""
                    }`}
                    onMouseEnter={() => setActiveIndex(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => toggle(o.id)}
                  >
                    {o.hex && <span className={ui.chipSwatch} style={{ background: o.hex }} aria-hidden="true" />}
                    {o.name}
                    {!o.active && " (inactive)"}
                    {isSelected && (
                      <span className={ui.multiCheck}>
                        <CheckIcon size={16} />
                      </span>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
      {error && <p className={ui.fieldError}>{error}</p>}
    </div>
  );
}
