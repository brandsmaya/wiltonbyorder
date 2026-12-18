"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { backUrlFor } from "@/lib/collection-return";
import { SAMPLE_SIZES, sampleRef } from "@/lib/sample-sizes";
import {
  type CategoryOption,
  type ColorOption,
  type DesignSource,
  analyse,
  useRecolored,
} from "../../(admin)/collection/_shared/designClient";
import { ColorPicker } from "../../(admin)/collection/_shared/DesignParts";
import InteriorView from "./interior/InteriorView";
import { DESIGN_VIEW_BACK } from "../DesignViewBar";
import styles from "../designView.module.css";

export type EditableDesign = {
  id: string;
  /** Name of the design (collection name, or the customer's own name for it). */
  name: string;
  /** Design number (of the collection design it is based on). */
  number: string;
  picks: string;
  repeatSize: string;
  fileType: "svg" | "png";
  originalUrl: string;
  renderUrl: string;
  width?: number;
  height?: number;
  colors: { original: string; colorId: string }[];
};

type Props = {
  /**
   * collection: a design from the Collection; "Add to my library" saves a copy.
   * mine:       one of the customer's own designs.
   * view:       an admin looking at a customer's design (read only).
   */
  mode: "collection" | "mine" | "view";
  design: EditableDesign;
  colors: ColorOption[];
  extraColors: ColorOption[];
  categories: CategoryOption[];
  /** view mode: whose design this is. */
  ownerName?: string;
  /** Shown when the page opens, e.g. after saving to My Library. */
  notice?: string;
};

type Section = "specs" | "colors" | "sample";
type Busy = null | "loading" | "saving" | "copying" | "deleting" | "ordering";
type Errors = { name?: string; colors?: string; size?: string };
type Message = { kind: "error" | "success"; text: string; href?: string } | null;

export default function CustomerDesignEditor({ mode, design, colors, extraColors, categories, ownerName, notice }: Props) {
  const router = useRouter();
  const ids = useId();
  const readOnly = mode === "view";

  const colorById = useMemo(() => new Map([...extraColors, ...colors].map((c) => [c.id, c])), [colors, extraColors]);

  const [source, setSource] = useState<DesignSource | null>(null);
  const slots = useMemo(() => design.colors.map((c) => c.original), [design.colors]);
  const [matches, setMatches] = useState<Record<string, string>>(() =>
    Object.fromEntries(design.colors.map((c) => [c.original, c.colorId]))
  );
  const [activeSlot, setActiveSlot] = useState<string | null>(null);
  const [open, setOpen] = useState<Section | null>("specs");
  const [name, setName] = useState(mode === "collection" ? "" : design.name);
  const [savePanel, setSavePanel] = useState(false);
  const [size, setSize] = useState<string>(SAMPLE_SIZES[0].id);
  const [busy, setBusy] = useState<Busy>(readOnly ? null : "loading");
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<Message>(notice ? { kind: "success", text: notice } : null);
  const [sampleMessage, setSampleMessage] = useState<Message>(null);
  const [interior, setInterior] = useState(false);

  // While Interior View is open, Back returns to the design (with its colours) instead of the list.
  useEffect(() => {
    if (!interior) return;
    const onBack = (e: Event) => {
      e.preventDefault();
      setInterior(false);
    };
    window.addEventListener(DESIGN_VIEW_BACK, onBack);
    return () => window.removeEventListener(DESIGN_VIEW_BACK, onBack);
  }, [interior]);
  const sampleRef_ = useRef<HTMLDivElement>(null);

  // Load the original file so it can be recoloured in the browser.
  useEffect(() => {
    if (readOnly) return;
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
  }, [readOnly, design.originalUrl, design.fileType, design.width, design.height]);

  const hexMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const s of slots) {
      const c = colorById.get(matches[s]);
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

  function toggle(section: Section) {
    setOpen((o) => (o === section ? null : section));
  }

  function pickColor(id: string) {
    if (!activeSlot) return;
    setMatches((m) => ({ ...m, [activeSlot]: id }));
    setErrors((e) => ({ ...e, colors: undefined }));
    setMessage(null);
    setSampleMessage(null);
  }

  /** The form fields every save or order needs: colours, size of the tile, and for PNGs the recoloured file. */
  async function designForm(): Promise<FormData | null> {
    if (!source) {
      setMessage({ kind: "error", text: "The design file is still loading. Please wait a moment." });
      return null;
    }
    if (slots.some((s) => !matches[s])) {
      setErrors((e) => ({ ...e, colors: "Choose a colour for every colour in the design." }));
      setOpen("colors");
      return null;
    }
    const body = new FormData();
    body.set("width", String(source.width));
    body.set("height", String(source.height));
    body.set("colors", JSON.stringify(slots.map((s) => ({ original: s, color: matches[s] }))));
    if (source.fileType === "png") {
      const blob = preview.pngBlob ?? (Object.keys(hexMap).length ? null : await (await fetch(source.originalUrl)).blob());
      if (!blob) {
        setMessage({ kind: "error", text: "The preview is still being prepared. Please try again in a moment." });
        return null;
      }
      body.set("render", blob, "design.png");
    }
    return body;
  }

  async function save(kind: "save" | "copy") {
    setMessage(null);
    if (!name.trim()) {
      setErrors((e) => ({ ...e, name: "Give your design a name." }));
      if (mode === "mine") setOpen("specs");
      return;
    }
    const body = await designForm();
    if (!body) return;
    body.set("name", name);
    if (mode === "collection") body.set("fromDesign", design.id);
    else if (kind === "copy") body.set("copyOf", design.id);

    const isUpdate = mode === "mine" && kind === "save";
    setBusy(kind === "copy" ? "copying" : "saving");
    try {
      const res = await fetch(isUpdate ? `/api/my-designs/${design.id}` : "/api/my-designs", {
        method: isUpdate ? "PATCH" : "POST",
        body,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors((e) => ({ ...e, ...(data.fieldErrors ?? {}) }));
        setMessage(
          data.error || !data.fieldErrors
            ? { kind: "error", text: data.error ?? "Something went wrong while saving. Please try again." }
            : null
        );
        setBusy(null);
        return;
      }
      if (!isUpdate) {
        router.push(`/my-library/${data.id}?saved=1`);
        router.refresh();
        return;
      }
      setMessage({ kind: "success", text: "Changes saved." });
      setBusy(null);
      router.refresh();
    } catch {
      setMessage({ kind: "error", text: "Couldn't reach the server. Check your connection and try again." });
      setBusy(null);
    }
  }

  async function orderSample() {
    setSampleMessage(null);
    const body = await designForm();
    if (!body) return;
    body.set("size", size);
    body.set(mode === "collection" ? "fromDesign" : "userDesign", design.id);
    setBusy("ordering");
    try {
      const res = await fetch("/api/sample-requests", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.fieldErrors?.colors) setErrors((e) => ({ ...e, colors: data.fieldErrors.colors }));
        setSampleMessage({
          kind: "error",
          text: data.fieldErrors?.size ?? data.fieldErrors?.colors ?? data.error ?? "Couldn't send your request. Please try again.",
        });
        return;
      }
      const chosen = SAMPLE_SIZES.find((s) => s.id === size)!;
      setSampleMessage({
        kind: "success",
        text: `Sample request ${sampleRef(data.id)} sent: ${chosen.width} × ${chosen.length} feet in the colours shown. Wilton Weavers will be in touch.`,
        href: `/my-library/samples/${data.id}`,
      });
    } catch {
      setSampleMessage({ kind: "error", text: "Couldn't reach the server. Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete “${design.name}” from your library? This can't be undone.`)) return;
    setBusy("deleting");
    try {
      const res = await fetch(`/api/my-designs/${design.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error();
      router.push(backUrlFor(window.location.pathname));
      router.refresh();
    } catch {
      setMessage({ kind: "error", text: "Couldn't delete the design. Please try again." });
      setBusy(null);
    }
  }

  const disabled = busy !== null && busy !== "loading";
  const title = mode === "collection" ? design.number : design.name;

  if (interior && previewUrl) {
    return (
      <InteriorView
        tileUrl={previewUrl}
        fileType={design.fileType}
        tileWidth={tileW || 200}
        tileHeight={tileH || 200}
        picks={design.picks}
        label={title}
        colors={slots
          .map((s) => colorById.get(matches[s]))
          .filter((c): c is ColorOption => !!c)
          .map((c) => ({ hex: c.hex, name: c.name, code: c.code }))}
      />
    );
  }

  return (
    <div className={styles.editor}>
      <div
        className={styles.preview}
        role="img"
        aria-label={`${title} preview`}
        style={{
          backgroundImage: previewUrl ? `url("${previewUrl}")` : undefined,
          backgroundSize: tileW && tileH ? `${tileW}px ${tileH}px` : undefined,
        }}
      />

      <div className={styles.panel}>
        {mode !== "collection" && (
          <p className={styles.eyebrow}>{readOnly ? `${ownerName}'s library` : "My Library"}</p>
        )}
        <h1 className={styles.designTitle}>{title}</h1>

        {!readOnly && (
          <div className={styles.actionRow}>
            <button
              type="button"
              className={styles.btnAccent}
              onClick={() => {
                setOpen("sample");
                requestAnimationFrame(() => sampleRef_.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
              }}
              disabled={disabled}
            >
              Order Sample <PlusCircleIcon />
            </button>
            {mode === "collection" ? (
              <button
                type="button"
                className={styles.btnDark}
                aria-expanded={savePanel}
                onClick={() => setSavePanel((v) => !v)}
                disabled={disabled}
              >
                Add to my library <TrayIcon />
              </button>
            ) : (
              <button type="button" className={styles.btnDark} onClick={() => save("save")} disabled={disabled}>
                {busy === "saving" ? "Saving…" : "Save changes"} <TrayIcon />
              </button>
            )}
            <button
              type="button"
              className={styles.btnDark}
              onClick={() => setInterior(true)}
              disabled={disabled || !source || !previewUrl}
            >
              Interior View <EyeIcon />
            </button>
          </div>
        )}

        {mode === "collection" && savePanel && (
          <div className={styles.inlineSave}>
            <label htmlFor={`${ids}-name`} className={styles.label}>
              Name for My Library
            </label>
            <div className={styles.inlineSaveRow}>
              <input
                id={`${ids}-name`}
                className={styles.input}
                value={name}
                maxLength={120}
                autoFocus
                placeholder="e.g. Lobby carpet – navy"
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? `${ids}-name-err` : undefined}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors((er) => ({ ...er, name: undefined }));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") save("save");
                }}
              />
              <button type="button" className={styles.btnAccentSmall} onClick={() => save("save")} disabled={disabled}>
                {busy === "saving" ? "Saving…" : "Save"}
              </button>
            </div>
            {errors.name && (
              <p id={`${ids}-name-err`} className={styles.fieldError}>
                {errors.name}
              </p>
            )}
            <p className={styles.hint}>Saves the design with the colours shown. The collection design itself doesn&rsquo;t change.</p>
          </div>
        )}

        {message && (
          <p className={message.kind === "error" ? styles.errorBanner : styles.successBanner} role={message.kind === "error" ? "alert" : "status"}>
            {message.text}
          </p>
        )}

        {/* Product Specifications */}
        <Accordion id={`${ids}-specs`} title="Product Specifications" open={open === "specs"} onToggle={() => toggle("specs")}>
          <dl className={styles.specs}>
            <dt>Design Name</dt>
            <dd>
              {mode === "mine" ? (
                <>
                  <input
                    className={styles.input}
                    aria-label="Design Name"
                    value={name}
                    maxLength={120}
                    aria-invalid={!!errors.name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setErrors((er) => ({ ...er, name: undefined }));
                      setMessage(null);
                    }}
                  />
                  {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
                </>
              ) : (
                design.name || "—"
              )}
            </dd>
            <dt>{mode === "collection" ? "Design Number" : "Based on Design"}</dt>
            <dd>{design.number || "—"}</dd>
            {design.picks && (
              <>
                <dt>Picks/MTR</dt>
                <dd>{design.picks}</dd>
              </>
            )}
            <dt>Repeat Size</dt>
            <dd>{design.repeatSize || "—"}</dd>
          </dl>
        </Accordion>

        {/* Customise Color */}
        <Accordion
          id={`${ids}-colors`}
          title={readOnly ? "Colors" : "Customise Color"}
          open={open === "colors"}
          onToggle={() => toggle("colors")}
        >
          <div className={styles.slots} role={readOnly ? "list" : "radiogroup"} aria-label="Colours in this design">
            {slots.map((s) => {
              const match = colorById.get(matches[s]);
              const selected = activeSlot === s;
              const content = (
                <>
                  <span className={styles.slotSwatch} style={{ background: match?.hex ?? s }} />
                  <span className={styles.slotName}>{match?.name ?? "Not chosen"}</span>
                  <span className={styles.slotCode}>{match?.code ?? s}</span>
                </>
              );
              return readOnly ? (
                <div key={s} role="listitem" className={styles.slot}>
                  {content}
                </div>
              ) : (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`${styles.slot} ${selected ? styles.slotActive : ""}`}
                  onClick={() => setActiveSlot(selected ? null : s)}
                  title={match ? `${match.name} ${match.code}` : "Not chosen"}
                  disabled={!source}
                >
                  {content}
                </button>
              );
            })}
          </div>
          {errors.colors && <p className={styles.fieldError}>{errors.colors}</p>}
          {!readOnly &&
            (activeSlot ? (
              <div className={styles.pickerWrap}>
                <ColorPicker
                  colors={colors}
                  categories={categories}
                  selectedId={matches[activeSlot] ?? null}
                  onPick={pickColor}
                  disabled={disabled}
                />
              </div>
            ) : (
              <p className={styles.hint} style={{ marginTop: 10 }}>
                {source ? "Click a colour above to change it." : "Loading the design file…"}
              </p>
            ))}
        </Accordion>

        {/* Sample Size */}
        {!readOnly && (
          <div ref={sampleRef_}>
            <Accordion id={`${ids}-sample`} title="Sample Size" open={open === "sample"} onToggle={() => toggle("sample")}>
              <div className={styles.sizes} role="radiogroup" aria-label="Sample size">
                {SAMPLE_SIZES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={size === s.id}
                    className={`${styles.size} ${size === s.id ? styles.sizeActive : ""}`}
                    onClick={() => {
                      setSize(s.id);
                      setSampleMessage(null);
                    }}
                  >
                    <strong>
                      {s.width} X {s.length}
                    </strong>
                    <span>feet</span>
                  </button>
                ))}
              </div>
              <button type="button" className={styles.submitSample} onClick={orderSample} disabled={disabled}>
                {busy === "ordering" ? "Sending…" : "Submit"}
              </button>
              <p className={styles.hint} style={{ marginTop: 10, textAlign: "center" }}>
                The sample is made in the colours shown in the preview.
              </p>
              {sampleMessage && (
                <p
                  className={sampleMessage.kind === "error" ? styles.errorBanner : styles.successBanner}
                  role={sampleMessage.kind === "error" ? "alert" : "status"}
                >
                  {sampleMessage.text}
                  {sampleMessage.href && (
                    <>
                      {" "}
                      <Link href={sampleMessage.href}>Track it in Sample Requests</Link>
                    </>
                  )}
                </p>
              )}
            </Accordion>
          </div>
        )}

        {mode === "mine" && (
          <div className={styles.textActions}>
            <button type="button" className={styles.textButton} onClick={() => save("copy")} disabled={disabled}>
              {busy === "copying" ? "Saving copy…" : "Save as new design"}
            </button>
            <button type="button" className={styles.deleteButton} onClick={remove} disabled={disabled}>
              <DeleteIcon /> {busy === "deleting" ? "Deleting…" : "Delete design"}
            </button>
          </div>
        )}

        {readOnly && (
          <p className={styles.hint} style={{ marginTop: 24 }}>
            This design belongs to {ownerName}. Only they can change it.
          </p>
        )}
      </div>
    </div>
  );
}

function Accordion({
  id,
  title,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.accordion}>
      <h2>
        <button
          type="button"
          className={`${styles.accHeader} ${open ? styles.accHeaderOpen : ""}`}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={onToggle}
        >
          {title}
          <ChevronIcon up={!open} />
        </button>
      </h2>
      {open && (
        <div id={`${id}-body`} className={styles.accBody}>
          {children}
        </div>
      )}
    </section>
  );
}

function ChevronIcon({ up }: { up: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="13" cy="13" r="12" />
      <path d={up ? "M8 15l5-5 5 5" : "M8 11l5 5 5-5"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PlusCircleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="11" cy="11" r="10" />
      <path d="M11 6.5v9M6.5 11h9" strokeLinecap="round" />
    </svg>
  );
}

function TrayIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="1.5" y="1.5" width="19" height="19" rx="4" />
      <path d="M11 5v8m-3.5-3.5L11 13l3.5-3.5M1.5 13.5h4.5l1.5 2.5h7l1.5-2.5h4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="22" height="16" viewBox="0 0 22 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M1 8c2.4-4.3 5.9-6.5 10-6.5S18.6 3.7 21 8c-2.4 4.3-5.9 6.5-10 6.5S3.4 12.3 1 8Z" />
      <circle cx="11" cy="8" r="3" />
    </svg>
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
