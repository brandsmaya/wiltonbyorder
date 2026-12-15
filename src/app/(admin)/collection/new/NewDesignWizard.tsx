"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { nearestColor } from "@/lib/design-colors";
import { quickAddLibrary } from "@/lib/library-actions";
import { CheckIcon, PlusCircleIcon } from "../../_components/icons";
import {
  type CategoryOption,
  type ColorOption,
  type DesignSource,
  type FieldErrors,
  type LibraryOption,
  MAX_BYTES,
  analyse,
  discardDraft,
  upload,
  useRecolored,
} from "../_shared/designClient";
import { ColorPicker, Dropzone, ProgressRing, TextInput } from "../_shared/DesignParts";
import styles from "../_shared/designEditor.module.css";


type Props = { colors: ColorOption[]; categories: CategoryOption[]; libraries: LibraryOption[] };

type Uploaded = DesignSource & { fileId: string };

type Step = "upload" | "uploading" | "review" | "details";

export default function NewDesignWizard({ colors, categories, libraries: initialLibraries }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("upload");
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [design, setDesign] = useState<Uploaded | null>(null);

  // Colour matching: original hex -> company colour id
  const [matches, setMatches] = useState<Record<string, string | null>>({});
  const [activeSlot, setActiveSlot] = useState<string | null>(null);

  const colorById = useMemo(() => new Map(colors.map((c) => [c.id, c])), [colors]);

  /* ---------- Upload ---------- */

  async function handleFile(file: File) {
    setUploadError(null);
    const lower = file.name.toLowerCase();
    if (!/\.(svg|png)$/.test(lower) && !/image\/(svg\+xml|png)/.test(file.type)) {
      setUploadError("Only SVG and PNG files are supported.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError("The file is larger than 10 MB.");
      return;
    }

    setStep("uploading");
    setProgress(0);
    try {
      // Read the colours locally while the file uploads.
      const [analysis, uploaded] = await Promise.all([analyse(file), upload(file, setProgress)]);
      if (design) {
        URL.revokeObjectURL(design.originalUrl);
        discardDraft(design.fileId);
      }
      const next: Uploaded = { ...analysis, fileId: uploaded.fileId, fileType: uploaded.fileType };
      setDesign(next);
      const initial: Record<string, string | null> = {};
      for (const d of next.detected) initial[d.hex] = nearestColor(d.hex, colors)?.id ?? null;
      setMatches(initial);
      setActiveSlot(next.detected[0]?.hex ?? null);
      setStep("review");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "The upload failed. Please try again.");
      setStep("upload");
    }
  }

  function uploadNew() {
    if (design) {
      URL.revokeObjectURL(design.originalUrl);
      discardDraft(design.fileId);
    }
    setDesign(null);
    setStep("upload");
  }

  /* ---------- Screens ---------- */

  if (step === "upload" || step === "uploading" || !design) {
    return (
      <div className={styles.centerWrap}>
        <div className={styles.card}>
          {step === "uploading" ? (
            <div className={styles.dropzone} role="status" aria-live="polite">
              <ProgressRing value={progress} />
              <p className={styles.uploadingText}>Uploading design . . .</p>
            </div>
          ) : (
            <>
              <Dropzone onFile={handleFile} error={uploadError} />
              <Link href="/collection" className={styles.cancelButton}>
                Cancel
              </Link>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <EditorScreens
      step={step}
      design={design}
      colors={colors}
      colorById={colorById}
      categories={categories}
      initialLibraries={initialLibraries}
      matches={matches}
      setMatches={setMatches}
      activeSlot={activeSlot}
      setActiveSlot={setActiveSlot}
      onUploadNew={uploadNew}
      onContinue={() => setStep("details")}
      onSaved={(slug) => {
        URL.revokeObjectURL(design.originalUrl);
        router.push(slug ? `/collection?library=${encodeURIComponent(slug)}` : "/collection");
        router.refresh();
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Review + details                                                    */
/* ------------------------------------------------------------------ */

function EditorScreens({
  step,
  design,
  colors,
  colorById,
  categories,
  initialLibraries,
  matches,
  setMatches,
  activeSlot,
  setActiveSlot,
  onUploadNew,
  onContinue,
  onSaved,
}: {
  step: Step;
  design: Uploaded;
  colors: ColorOption[];
  colorById: Map<string, ColorOption>;
  categories: CategoryOption[];
  initialLibraries: LibraryOption[];
  matches: Record<string, string | null>;
  setMatches: React.Dispatch<React.SetStateAction<Record<string, string | null>>>;
  activeSlot: string | null;
  setActiveSlot: (hex: string) => void;
  onUploadNew: () => void;
  onContinue: () => void;
  onSaved: (librarySlug: string | null) => void;
}) {
  const details = step === "details";

  // Hex map used for the live preview (only on the details step).
  const hexMap = useMemo(() => {
    if (!details) return {};
    const m: Record<string, string> = {};
    for (const [orig, id] of Object.entries(matches)) {
      const c = id ? colorById.get(id) : undefined;
      if (c) m[orig] = c.hex.toUpperCase();
    }
    return m;
  }, [details, matches, colorById]);

  const { url: previewUrl, pngBlob } = useRecolored(design, hexMap);

  return (
    <div className={styles.editor}>
      <div
        className={styles.preview}
        role="img"
        aria-label={details ? "Design preview with the chosen colours" : "Uploaded design preview"}
        style={{
          backgroundImage: previewUrl ? `url("${previewUrl}")` : undefined,
          backgroundSize: `${design.width}px ${design.height}px`,
        }}
      />
      <div className={styles.panel}>
        {details ? (
          <DetailsForm
            design={design}
            colors={colors}
            colorById={colorById}
            categories={categories}
            initialLibraries={initialLibraries}
            matches={matches}
            setMatches={setMatches}
            activeSlot={activeSlot}
            setActiveSlot={setActiveSlot}
            pngBlob={pngBlob}
            onSaved={onSaved}
          />
        ) : (
          <>
            <h2 className={styles.sectionTitle}>Uploaded Design</h2>
            <div className={styles.uploadedBox}>
              <div
                className={styles.thumb}
                style={{ backgroundImage: `url("${design.originalUrl}")`, backgroundSize: `${design.width}px ${design.height}px` }}
                role="img"
                aria-label="Uploaded file"
              />
              <button type="button" className={styles.darkButton} onClick={onUploadNew}>
                Upload New
              </button>
            </div>

            <h2 className={styles.sectionTitle}>Colors</h2>
            {design.detected.length ? (
              <ul className={styles.detectedList}>
                {design.detected.map((d) => (
                  <li key={d.hex} className={styles.detectedItem}>
                    <span className={styles.bigSwatch} style={{ background: d.hex }} />
                    <span className={styles.detectedHex}>{d.hex}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.notice}>No colours were found in this file. Try another file.</p>
            )}
            {design.fileType === "png" && (
              <p className={styles.hint}>
                Colours in PNG files are estimated. Upload an SVG vector file for an accurate result.
              </p>
            )}

            <button
              type="button"
              className={styles.primaryButton}
              onClick={onContinue}
              disabled={!design.detected.length}
            >
              Continue
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function DetailsForm({
  design,
  colors,
  colorById,
  categories,
  initialLibraries,
  matches,
  setMatches,
  activeSlot,
  setActiveSlot,
  pngBlob,
  onSaved,
}: {
  design: Uploaded;
  colors: ColorOption[];
  colorById: Map<string, ColorOption>;
  categories: CategoryOption[];
  initialLibraries: LibraryOption[];
  matches: Record<string, string | null>;
  setMatches: React.Dispatch<React.SetStateAction<Record<string, string | null>>>;
  activeSlot: string | null;
  setActiveSlot: (hex: string) => void;
  pngBlob: Blob | null;
  onSaved: (librarySlug: string | null) => void;
}) {
  const ids = useId();
  const [fields, setFields] = useState({ name: "", number: "", picks: "", repeatSize: "" });
  const [libraries, setLibraries] = useState(initialLibraries);
  const [chosenLibraries, setChosenLibraries] = useState<string[]>([]);
  const [addingLibrary, setAddingLibrary] = useState(false);
  const [newLibrary, setNewLibrary] = useState("");
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [addPending, startAdd] = useTransition();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const activeMatch = activeSlot ? matches[activeSlot] : null;

  function pickColor(id: string) {
    if (!activeSlot) return;
    setMatches((m) => ({ ...m, [activeSlot]: id }));
    setErrors((e) => ({ ...e, colors: undefined }));
  }

  function setField(k: keyof typeof fields, v: string) {
    setFields((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  }

  function addLibrary() {
    setLibraryError(null);
    startAdd(async () => {
      const res = await quickAddLibrary(newLibrary);
      if (!res.ok) {
        setLibraryError(res.message);
        return;
      }
      setLibraries((l) => [...l, res.library]);
      setChosenLibraries((c) => [...c, res.library.id]);
      setErrors((e) => ({ ...e, libraries: undefined }));
      setNewLibrary("");
      setAddingLibrary(false);
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const local: FieldErrors = {};
    if (!fields.name.trim()) local.name = "Enter the design name.";
    if (!fields.number.trim()) local.number = "Enter the design number.";
    if (fields.picks.trim() && !(Number(fields.picks) > 0)) local.picks = "Enter a number, e.g. 320.";
    if (!chosenLibraries.length) local.libraries = "Choose at least one library.";
    if (design.detected.some((d) => !matches[d.hex])) local.colors = "Match every colour in the design to a company colour.";
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }

    const body = new FormData();
    body.set("fileId", design.fileId);
    body.set("name", fields.name);
    body.set("number", fields.number);
    body.set("picks", fields.picks);
    body.set("repeatSize", fields.repeatSize);
    body.set("width", String(design.width));
    body.set("height", String(design.height));
    for (const id of chosenLibraries) body.append("libraries", id);
    body.set("colors", JSON.stringify(design.detected.map((d) => ({ original: d.hex, color: matches[d.hex] }))));
    if (design.fileType === "png") {
      if (!pngBlob) {
        setFormError("The preview is still being prepared. Please try again in a moment.");
        return;
      }
      body.set("render", pngBlob, `${fields.number}.png`);
    }

    setSaving(true);
    try {
      const res = await fetch("/api/designs", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fieldErrors ?? {});
        setFormError(data.error ?? (data.fieldErrors ? null : "Something went wrong while saving. Please try again."));
        setSaving(false);
        return;
      }
      const first = libraries.find((l) => l.id === chosenLibraries[0]);
      onSaved(first?.slug ?? null);
    } catch {
      setFormError("Couldn't reach the server. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate>
      {/* Colours in the design and what they are matched to */}
      <h2 className={styles.sectionTitle} id={`${ids}-default`}>
        Default Color
      </h2>
      <div className={styles.slots} role="radiogroup" aria-labelledby={`${ids}-default`}>
        {design.detected.map((d) => {
          const match = matches[d.hex] ? colorById.get(matches[d.hex]!) : undefined;
          const selected = activeSlot === d.hex;
          return (
            <button
              key={d.hex}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`${styles.slot} ${selected ? styles.slotActive : ""}`}
              onClick={() => setActiveSlot(d.hex)}
              title={`Colour in the file: ${d.hex}`}
            >
              {selected && (
                <span className={styles.slotCheck} aria-hidden="true">
                  <CheckIcon size={14} />
                </span>
              )}
              <span className={styles.slotSwatch} style={{ background: match?.hex ?? d.hex }}>
                <span className={styles.slotOriginal} style={{ background: d.hex }} aria-hidden="true" />
              </span>
              {match ? (
                <>
                  <span className={styles.slotName}>{match.name}</span>
                  <span className={styles.slotCode}>{match.code}</span>
                </>
              ) : (
                <>
                  <span className={styles.slotName}>Not matched</span>
                  <span className={styles.slotCode}>{d.hex}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
      {errors.colors && <p className={styles.fieldError}>{errors.colors}</p>}

      <h2 className={styles.sectionTitle}>Change Color</h2>
      <ColorPicker colors={colors} categories={categories} selectedId={activeMatch ?? null} onPick={pickColor} />


      {/* Design details */}
      <h2 className={styles.sectionTitle}>Design Details</h2>
      <div className={styles.detailsGrid}>
        <TextInput id={`${ids}-name`} label="Design Name:" value={fields.name} onChange={(v) => setField("name", v)} error={errors.name} placeholder="Rimona" />
        <TextInput id={`${ids}-number`} label="Design Number:" value={fields.number} onChange={(v) => setField("number", v)} error={errors.number} placeholder="2400212" />
        <TextInput id={`${ids}-picks`} label="Picks/ MTR:" value={fields.picks} onChange={(v) => setField("picks", v)} error={errors.picks} placeholder="320" inputMode="decimal" />
        <TextInput id={`${ids}-repeat`} label="Repeat Size:" value={fields.repeatSize} onChange={(v) => setField("repeatSize", v)} error={errors.repeatSize} placeholder={`0.12" X 0.49"`} />
      </div>

      {/* Libraries */}
      <h2 className={styles.sectionTitle} id={`${ids}-lib`}>
        Choose Library
      </h2>
      {libraries.length ? (
        <ul className={styles.libraryList} aria-labelledby={`${ids}-lib`}>
          {libraries.map((l) => (
            <li key={l.id}>
              <label className={styles.libraryItem}>
                <input
                  type="checkbox"
                  checked={chosenLibraries.includes(l.id)}
                  onChange={(e) => {
                    setChosenLibraries((c) => (e.target.checked ? [...c, l.id] : c.filter((x) => x !== l.id)));
                    setErrors((er) => ({ ...er, libraries: undefined }));
                  }}
                />
                {l.name}
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.notice}>No libraries yet. Add one below.</p>
      )}
      {errors.libraries && <p className={styles.fieldError}>{errors.libraries}</p>}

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
          <button type="button" className={styles.smallButton} onClick={addLibrary} disabled={addPending}>
            {addPending ? "Adding…" : "Add"}
          </button>
          <button type="button" className={styles.linkButton} onClick={() => setAddingLibrary(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className={styles.addLibrary} onClick={() => setAddingLibrary(true)}>
          <PlusCircleIcon size={26} /> Add Library
        </button>
      )}
      {libraryError && <p className={styles.fieldError}>{libraryError}</p>}

      {formError && (
        <p className={styles.errorBanner} role="alert">
          {formError}
        </p>
      )}
      <button type="submit" className={styles.primaryButton} disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </button>
    </form>
  );
}
