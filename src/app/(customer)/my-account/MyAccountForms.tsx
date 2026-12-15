"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { LOGO_MAX_HEIGHT, LOGO_MAX_WIDTH } from "@/lib/logo";
import { type MyAccountState, updateMyAccount, updateMyPassword } from "@/lib/my-account-actions";
import styles from "../customer.module.css";

const idle: MyAccountState = { status: "idle" };

type DetailsProps = { name: string; email: string; currentLogo: string | null };

export function AccountDetailsForm({ name: initialName, email: initialEmail, currentLogo }: DetailsProps) {
  const [state, action, pending] = useActionState(updateMyAccount, idle);
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [logo, setLogo] = useState<{ blob: Blob; url: string; note?: string } | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (logo) URL.revokeObjectURL(logo.url);
  }, [logo]);

  async function onFile(file: File) {
    setLogoError(null);
    if (file.type !== "image/png" && !/\.png$/i.test(file.name)) {
      setLogoError("The logo must be a PNG file.");
      return;
    }
    try {
      const prepared = await fitLogo(file);
      setLogo({ ...prepared, url: URL.createObjectURL(prepared.blob) });
      setRemoveLogo(false);
    } catch {
      setLogoError("That file couldn't be read as an image. Try another PNG.");
    }
  }

  // Once saved, the new logo is the current one (the page reloads it).
  const [handled, setHandled] = useState<MyAccountState | null>(null);
  if (state.status === "success" && handled !== state) {
    setHandled(state);
    setLogo(null);
    setRemoveLogo(false);
  }

  const err = state.status === "error" ? state.fieldErrors ?? {} : {};
  const shownLogo = logo?.url ?? (removeLogo ? null : currentLogo);

  return (
    <form
      action={(fd) => {
        if (logo) fd.set("logo", logo.blob, "logo.png");
        if (removeLogo) fd.set("removeLogo", "1");
        action(fd);
      }}
      noValidate
    >
      <div className={styles.field}>
        <label htmlFor="name" className={styles.label}>
          Name:
        </label>
        <input
          id="name"
          name="name"
          className={styles.input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="organization"
          aria-invalid={!!err.name}
          aria-describedby={err.name ? "name-error" : undefined}
        />
        {err.name && (
          <p id="name-error" className={styles.fieldError}>
            {err.name}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor="email" className={styles.label}>
          Email:
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className={styles.input}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          aria-invalid={!!err.email}
          aria-describedby={err.email ? "email-error" : undefined}
        />
        {err.email && (
          <p id="email-error" className={styles.fieldError}>
            {err.email}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <span className={styles.label} id="logo-label">
          Upload Logo:
        </span>
        <button
          type="button"
          className={`${styles.drop} ${dragging ? styles.dropActive : ""}`}
          aria-labelledby="logo-label"
          aria-describedby="logo-help"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) onFile(f);
          }}
        >
          <span className={styles.dropIcon}>
            <CloudIcon />
          </span>
          <span className={styles.dropTitle}>Click here to upload or drag and drop</span>
          <span id="logo-help" className={styles.dropText}>
            Supports: PNG, maximum size {LOGO_MAX_WIDTH} px width and {LOGO_MAX_HEIGHT} px height
          </span>
        </button>
        <input
          ref={input}
          type="file"
          accept="image/png,.png"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onFile(f);
          }}
        />
        {shownLogo && (
          <div className={styles.logoPreview}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shownLogo} alt="Your logo" />
            <span>{logo ? logo.note ?? "New logo, not saved yet" : "Current logo"}</span>
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => {
                setLogo(null);
                setRemoveLogo(!logo && !!currentLogo);
              }}
            >
              {logo ? "Undo" : "Remove"}
            </button>
          </div>
        )}
        {removeLogo && <p className={styles.dropText}>The Wilton Weavers logo will show again after you save.</p>}
        {(logoError || err.logo) && <p className={styles.fieldError}>{logoError ?? err.logo}</p>}
      </div>

      <button type="submit" className={styles.primary} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </button>
      <StatusNote state={state} />
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(updateMyPassword, idle);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const err = state.status === "error" ? state.fieldErrors ?? {} : {};

  // Clear the boxes once the password has been changed.
  const [handled, setHandled] = useState<MyAccountState | null>(null);
  if (state.status === "success" && handled !== state) {
    setHandled(state);
    setPassword("");
    setConfirm("");
  }

  return (
    <form action={action} noValidate>
      <div className={styles.field}>
        <label htmlFor="new-password" className={styles.label}>
          New Password:
        </label>
        <input
          id="new-password"
          name="password"
          type="password"
          className={styles.input}
          placeholder="********"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!err.password}
          aria-describedby={err.password ? "password-error" : undefined}
        />
        {err.password && (
          <p id="password-error" className={styles.fieldError}>
            {err.password}
          </p>
        )}
      </div>
      <div className={styles.field}>
        <label htmlFor="confirm-password" className={styles.label}>
          Confirm Password:
        </label>
        <input
          id="confirm-password"
          name="confirm"
          type="password"
          className={styles.input}
          placeholder="********"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={!!err.confirm}
          aria-describedby={err.confirm ? "confirm-error" : undefined}
        />
        {err.confirm && (
          <p id="confirm-error" className={styles.fieldError}>
            {err.confirm}
          </p>
        )}
      </div>
      <button type="submit" className={styles.primary} disabled={pending}>
        {pending ? "Updating…" : "Update Password"}
      </button>
      <StatusNote state={state} />
    </form>
  );
}

function StatusNote({ state }: { state: MyAccountState }) {
  if (!state.message) return null;
  const ok = state.status === "success";
  return (
    <p className={`${styles.note} ${ok ? styles.noteSuccess : styles.noteError}`} role={ok ? "status" : "alert"}>
      {state.message}
    </p>
  );
}

/** Loads a PNG and, if it is bigger than the logo area, scales it down to fit (keeping its shape). */
async function fitLogo(file: File): Promise<{ blob: Blob; note?: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) throw new Error("empty");
    const scale = Math.min(1, LOGO_MAX_WIDTH / w, LOGO_MAX_HEIGHT / h);
    if (scale === 1 && file.size <= 200 * 1024) return { blob: file };
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, cw, ch);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/png")
    );
    return { blob, note: scale < 1 ? `Resized from ${w} × ${h} to ${cw} × ${ch} px, not saved yet` : undefined };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function CloudIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M10 23H8.5a6 6 0 0 1-.8-11.95A8 8 0 0 1 23.3 9.6 6.5 6.5 0 0 1 23.5 23H22" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 27V15m-4.5 4.5L16 15l4.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
