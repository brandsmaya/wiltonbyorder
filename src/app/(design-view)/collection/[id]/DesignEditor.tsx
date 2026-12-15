"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { nearestColor } from "@/lib/design-colors";
import type { DesignDetail } from "@/lib/designs";
import { collectionReturnUrl } from "@/lib/collection-return";
import { quickAddLibrary } from "@/lib/library-actions";
import CategoryMultiSelect from "../../../(admin)/_components/CategoryMultiSelect";
import { PlusCircleIcon } from "../../../(admin)/_components/icons";
import {
  type CategoryOption,
  type ColorOption,
  type DesignSource,
  type FieldErrors,
  MAX_BYTES,
  analyse,
  discardDraft,
  upload,
  useRecolored,
} from "../../../(admin)/collection/_shared/designClient";
import { ColorPicker } from "../../../(admin)/collection/_shared/DesignParts";
import styles from "../../designView.module.css";

type LibraryOption = { id: string; name: string; slug: string; active: boolean };

type Props = {
  design: DesignDetail;
  colors: ColorOption[];
  /** Inactive colours the design still uses (shown, but not offered in the picker). */
  extraColors: ColorOption[];
  categories: CategoryOption[];
  libraries: LibraryOption[];
};

type Busy = null | "loading" | "uploading" | "saving" | "copying" | "deleting";

export default function DesignEditor({ design, colors, extraColors, categories, libraries: initialLibraries }: Props) {
  const router = useRouter();
  const ids = useId();
  const fileInput = useRef<HTMLInputElement>(null);

  const colorById = useMemo(
    () => new Map([...extraColors, ...colors].map((c) => [c.id, c])),
    [colors, extraColors]
  );

  // The file being edited. Until it has loaded, the saved preview is shown.
  const [source, setSource] = useState<DesignSource | null>(null);
  const [slots, setSlots] = useState<string[]>(() => design.colors.map((c) => c.original));
  const [matches, setMatches] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(design.colors.map((c) => [c.original, c.colorId]))
  );
  const [activeSlot, setActiveSlot] = useState<string | null>(null);

  const [fields, setFields] = useState({
    name: design.name,
    number: design.number,
    picks: design.picks,
    repeatSize: design.repeatSize,
  });
  const [libraries, setLibraries] = useState(initialLibraries);
  const [chosenLibraries, setChosenLibraries] = useState(design.libraryIds);
  const [addingLibrary, setAddingLibrary] = useState(false);
  const [newLibrary, setNewLibrary] = useState("");
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [addPending, startAdd] = useTransition();

  const [busy, setBusy] = useState<Busy>("loading");
  const [progress, setProgress] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  // Load the saved design's original file so it can be recoloured in the browser.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(design.originalUrl);
        if (!res.ok) throw new Error();
        const loaded = await analyse(await res.blob(), design.originalUrl);
        if (cancelled) return;
        setSource({ ...loaded, fileId: null, fileType: design.fileType, width: design.width ?? loaded.width, height: design.height ?? loaded.height });
      } catch {
        if (!cancelled) setMessage({ kind: "error", text: "Couldn't load the design file, so colours can't be changed right now." });
      } finally {
        if (!cancelled) setBusy(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [design.originalUrl, design.fileType, design.width, design.height]);

  // Free a draft upload that was never saved when leaving the page.
  const draftRef = useRef<string | null>(null);
  useEffect(() => {
    draftRef.current = source?.fileId ?? null;
  }, [source]);
  useEffect(() => () => {
    if (draftRef.current) discardDraft(draftRef.current);
  }, []);

  const hexMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const s of slots) {
      const c = matches[s] ? colorById.get(matches[s]!) : undefined;
      if (c) m[s] = c.hex.toUpperCase();
    }
    return m;
  }, [slots, matches, colorById]);

  const emptySource: DesignSource = useMemo(
    () => ({ fileId: null, fileType: design.fileType, width: 0, height: 0, originalUrl: design.renderUrl, detected: [] }),
    [design.fileType, design.renderUrl]
  );
  const preview = useRecolored(source ?? emptySource, source ? hexMap : {});
  const previewUrl = source ? preview.url : design.renderUrl;
  const tileW = source?.width || design.width;
  const tileH = source?.height || design.height;

  /* ---------- Actions ---------- */

  function setField(k: keyof typeof fields, v: string) {
    setFields((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setMessage(null);
  }

  function pickColor(id: string) {
    if (!activeSlot) return;
    setMatches((m) => ({ ...m, [activeSlot]: id }));
    setErrors((e) => ({ ...e, colors: undefined }));
    setMessage(null);
  }

  function addLibrary() {
    setLibraryError(null);
    startAdd(async () => {
      const res = await quickAddLibrary(newLibrary);
      if (!res.ok) {
        setLibraryError(res.message);
        return;
      }
      setLibraries((l) => [...l, { ...res.library, active: true }]);
      setChosenLibraries((c) => [...c, res.library.id]);
      setErrors((e) => ({ ...e, libraries: undefined }));
      setNewLibrary("");
      setAddingLibrary(false);
    });
  }

  async function onNewFile(file: File) {
    setMessage(null);
    if (!/\.(svg|png)$/i.test(file.name) && !/image\/(svg\+xml|png)/.test(file.type)) {
      setMessage({ kind: "error", text: "Only SVG and PNG files are supported." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setMessage({ kind: "error", text: "The file is larger than 10 MB." });
      return;
    }
    setBusy("uploading");
    setProgress(0);
    try {
      const [loaded, uploaded] = await Promise.all([analyse(file), upload(file, setProgress)]);
      if (source?.fileId) discardDraft(source.fileId);
      const next: DesignSource = { ...loaded, fileId: uploaded.fileId, fileType: uploaded.fileType };
      // Keep matches for colours that are still in the new file; suggest the nearest for the rest.
      const nextMatches: Record<string, string | null> = {};
      for (const d of next.detected) {
        nextMatches[d.hex] = matches[d.hex] ?? nearestColor(d.hex, colors)?.id ?? null;
      }
      setSource(next);
      setSlots(next.detected.map((d) => d.hex));
      setMatches(nextMatches);
      setActiveSlot(null);
      setMessage({
        kind: "success",
        text: `New file loaded with ${next.detected.length} colour${next.detected.length === 1 ? "" : "s"}. Check the colours, then Save Changes.`,
      });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "The upload failed. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  function validate(): boolean {
    const local: FieldErrors = {};
    if (!fields.name.trim()) local.name = "Enter the design name.";
    if (!fields.number.trim()) local.number = "Enter the design number.";
    if (fields.picks.trim() && !(Number(fields.picks) > 0)) local.picks = "Enter a number, e.g. 320.";
    if (!chosenLibraries.length) local.libraries = "Choose at least one library.";
    if (!slots.length || slots.some((s) => !matches[s])) local.colors = "Match every colour in the design to a company colour.";
    setErrors(local);
    return !Object.keys(local).length;
  }

  async function submit(kind: "save" | "copy") {
    setMessage(null);
    if (!source) {
      setMessage({ kind: "error", text: "The design file is still loading. Please wait a moment." });
      return;
    }
    if (!validate()) return;

    const body = new FormData();
    if (source.fileId) body.set("fileId", source.fileId);
    if (kind === "copy") body.set("copyOf", design.id);
    body.set("name", fields.name);
    body.set("number", fields.number);
    body.set("picks", fields.picks);
    body.set("repeatSize", fields.repeatSize);
    body.set("width", String(source.width));
    body.set("height", String(source.height));
    for (const id of chosenLibraries) body.append("libraries", id);
    body.set("colors", JSON.stringify(slots.map((s) => ({ original: s, color: matches[s] }))));
    if (source.fileType === "png") {
      // Unchanged colours: the recoloured PNG is the original, as a PNG blob.
      const blob = preview.pngBlob ?? (Object.keys(hexMap).length ? null : await (await fetch(source.originalUrl)).blob());
      if (!blob) {
        setMessage({ kind: "error", text: "The preview is still being prepared. Please try again in a moment." });
        return;
      }
      body.set("render", blob, `${fields.number}.png`);
    }

    setBusy(kind === "save" ? "saving" : "copying");
    try {
      const res = await fetch(kind === "save" ? `/api/designs/${design.id}` : "/api/designs", {
        method: kind === "save" ? "PATCH" : "POST",
        body,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fieldErrors ?? {});
        if (data.fieldErrors?.number && kind === "copy") {
          setErrors({ ...data.fieldErrors, number: `${data.fieldErrors.number} Give the new design its own number.` });
        }
        setMessage(
          data.error || !data.fieldErrors
            ? { kind: "error", text: data.error ?? "Something went wrong while saving. Please try again." }
            : null
        );
        setBusy(null);
        return;
      }
      // The draft upload now belongs to a saved design.
      draftRef.current = null;
      if (kind === "copy") {
        router.push(`/collection/${data.id}`);
        return;
      }
      setSource((s) => (s ? { ...s, fileId: null } : s));
      setMessage({ kind: "success", text: "Changes saved." });
      setBusy(null);
      router.refresh();
    } catch {
      setMessage({ kind: "error", text: "Couldn't reach the server. Check your connection and try again." });
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete design ${design.number}? This can't be undone.`)) return;
    setBusy("deleting");
    try {
      const res = await fetch(`/api/designs/${design.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error();
      router.push(collectionReturnUrl());
      router.refresh();
    } catch {
      setMessage({ kind: "error", text: "Couldn't delete the design. Please try again." });
      setBusy(null);
    }
  }

  const disabled = busy !== null && busy !== "loading";

  /* ---------- Render ---------- */

  return (
    <div className={styles.editor}>
      <div
        className={styles.preview}
        role="img"
        aria-label={`Design ${design.number} preview`}
        style={{
          backgroundImage: previewUrl ? `url("${previewUrl}")` : undefined,
          backgroundSize: tileW && tileH ? `${tileW}px ${tileH}px` : undefined,
        }}
      >
        {busy === "uploading" && (
          <div className={styles.previewOverlay} role="status" aria-live="polite">
            Uploading new file… {Math.round(progress)}%
          </div>
        )}
      </div>

      <div className={styles.panel}>
        <h2 className={styles.title} id={`${ids}-colors`}>
          Colors
        </h2>
        <div className={styles.slots} role="radiogroup" aria-labelledby={`${ids}-colors`}>
          {slots.map((s) => {
            const match = matches[s] ? colorById.get(matches[s]!) : undefined;
            const selected = activeSlot === s;
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`${styles.slot} ${selected ? styles.slotActive : ""}`}
                onClick={() => setActiveSlot(selected ? null : s)}
                title={`${match ? `${match.name} ${match.code}` : "Not matched"} · colour in the file: ${s}`}
                disabled={!source}
              >
                <span className={styles.slotSwatch} style={{ background: match?.hex ?? s }} />
                <span className={styles.slotName}>{match?.name ?? "Not matched"}</span>
                <span className={styles.slotCode}>{match?.code ?? s}</span>
              </button>
            );
          })}
        </div>
        {errors.colors && <p className={styles.fieldError}>{errors.colors}</p>}

        <h2 className={styles.title}>Choose Color</h2>
        {activeSlot ? (
          <ColorPicker
            colors={colors}
            categories={categories}
            selectedId={matches[activeSlot] ?? null}
            onPick={pickColor}
            disabled={disabled}
          />
        ) : (
          <p className={styles.hint}>
            {source ? "Click a colour above to change it." : "Loading the design file…"}
          </p>
        )}

        <h2 className={`${styles.title} ${styles.detailsTitle}`}>Design Details</h2>
        <div className={styles.grid}>
          <Field id={`${ids}-name`} label="Design Name" value={fields.name} onChange={(v) => setField("name", v)} error={errors.name} />
          <Field id={`${ids}-number`} label="Design Number" value={fields.number} onChange={(v) => setField("number", v)} error={errors.number} />
          <Field id={`${ids}-picks`} label="Picks/MTR" type="number" value={fields.picks} onChange={(v) => setField("picks", v)} error={errors.picks} />
          <Field id={`${ids}-repeat`} label="Repeat Size" value={fields.repeatSize} onChange={(v) => setField("repeatSize", v)} error={errors.repeatSize} />
        </div>

        <div className={styles.libraries}>
          <CategoryMultiSelect
            label="Choose Library"
            name="libraries"
            options={libraries.map(({ id, name, active }) => ({ id, name, active }))}
            value={chosenLibraries}
            onChange={(v) => {
              setChosenLibraries(v);
              setErrors((e) => ({ ...e, libraries: undefined }));
              setMessage(null);
            }}
            error={errors.libraries}
            placeholder="Select libraries"
            emptyText="No libraries yet. Use Add Library below."
          />
        </div>

        {addingLibrary ? (
          <div className={styles.addLibraryRow}>
            <input
              className={styles.input}
              placeholder="Library name"
              aria-label="New library name"
              value={newLibrary}
              autoFocus
              onChange={(e) => setNewLibrary(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLibrary();
                } else if (e.key === "Escape") setAddingLibrary(false);
              }}
            />
            <button type="button" className={styles.outlineButton} onClick={addLibrary} disabled={addPending}>
              {addPending ? "Adding…" : "Add"}
            </button>
            <button type="button" className={styles.textButton} onClick={() => setAddingLibrary(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className={styles.addLibrary} onClick={() => setAddingLibrary(true)}>
            <PlusCircleIcon size={22} /> Add Library
          </button>
        )}
        {libraryError && <p className={styles.fieldError}>{libraryError}</p>}

        {message && (
          <p className={message.kind === "error" ? styles.errorBanner : styles.successBanner} role={message.kind === "error" ? "alert" : "status"}>
            {message.text}
          </p>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.outlineButton} onClick={() => router.push(collectionReturnUrl())} disabled={disabled}>
            Cancel
          </button>
          <button type="button" className={styles.outlineButton} onClick={() => submit("copy")} disabled={disabled}>
            {busy === "copying" ? "Saving copy…" : "Save as new design"}
          </button>
          <button type="button" className={styles.outlineButton} onClick={() => fileInput.current?.click()} disabled={disabled}>
            {busy === "uploading" ? `Uploading ${Math.round(progress)}%` : "Upload New"}
          </button>
        </div>
        <button type="button" className={styles.saveButton} onClick={() => submit("save")} disabled={disabled}>
          {busy === "saving" ? "Saving…" : "Save Changes"}
        </button>
        <button type="button" className={styles.deleteButton} onClick={remove} disabled={disabled}>
          <DeleteIcon /> {busy === "deleting" ? "Deleting…" : "Delete Design"}
        </button>

        <input
          ref={fileInput}
          type="file"
          accept=".svg,.png,image/svg+xml,image/png"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onNewFile(f);
          }}
        />
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        min={type === "number" ? 0 : undefined}
        className={styles.input}
        value={value}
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

function DeleteIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle cx="10" cy="10" r="8.5" />
      <path d="M7 7l6 6M13 7l-6 6" strokeLinecap="round" />
    </svg>
  );
}
