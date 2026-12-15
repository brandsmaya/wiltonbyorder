"use client";

import Link from "next/link";
import { normalizeHex } from "@/lib/color-utils";
import { CheckIcon } from "./icons";
import ui from "../ui.module.css";

export function ColorPreview({ hex }: { hex: string }) {
  const valid = normalizeHex(hex);
  return (
    <div
      className={`${ui.preview} ${valid ? "" : ui.previewInvalid}`}
      style={valid ? { backgroundColor: valid } : undefined}
      role="img"
      aria-label={valid ? `Colour preview ${valid}` : "No valid colour yet"}
    />
  );
}

export function HexField({
  id,
  label,
  value,
  onChange,
  error,
  placeholder = "#FF0000",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder?: string;
}) {
  const valid = normalizeHex(value);
  return (
    <div className={ui.field}>
      <label htmlFor={id} className={ui.label}>
        {label}
      </label>
      <div className={ui.inputRow}>
        <input
          id={id}
          name="hex"
          className={`${ui.input} ${ui.inputWithPicker}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => valid && onChange(valid)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          maxLength={7}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <input
          type="color"
          className={ui.picker}
          value={(valid ?? "#ffffff").toLowerCase()}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          aria-label="Pick a colour"
          tabIndex={-1}
        />
      </div>
      {error && (
        <p id={`${id}-error`} className={ui.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  id,
  name,
  label,
  value,
  onChange,
  error,
  placeholder,
  required,
  type = "text",
  autoComplete = "off",
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder?: string;
  /** Shows a red asterisk after the label. */
  required?: boolean;
  type?: string;
  autoComplete?: string;
}) {
  return (
    <div className={ui.field}>
      <label htmlFor={id} className={ui.label}>
        {label}
        {required && (
          <span className={ui.required} aria-hidden="true">
            {" "}*
          </span>
        )}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required={required}
        className={ui.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} className={ui.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}

export function StatusToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className={ui.field}>
      <span className={ui.label} id="status-label">
        Status
      </span>
      <label className={ui.toggle}>
        <input
          type="checkbox"
          name="active"
          className={ui.toggleInput}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-labelledby="status-label"
        />
        <span className={ui.toggleTrack} aria-hidden="true" />
        {checked ? "Active" : "Inactive"}
      </label>
    </div>
  );
}

export function FormActions({ cancelHref, pending }: { cancelHref: string; pending: boolean }) {
  return (
    <div className={ui.formActions}>
      <Link href={cancelHref} className={ui.cancelButton}>
        Cancel
      </Link>
      <button type="submit" className={ui.saveButton} disabled={pending}>
        {pending ? "Saving…" : "Save"} <CheckIcon />
      </button>
    </div>
  );
}
