"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FALLBACK_PIXELS_PER_METRE, ROOMS, floorSizeLabel } from "./rooms";
import { type Texture, loadImage, makeTexture, renderRoom } from "./renderRoom";
import {
  type Area,
  type Bends,
  type Photo,
  type Quad,
  defaultQuad,
  drawFurniture,
  isSimpleOutline,
  isValidQuad,
  makeMask,
  noBends,
  outline,
  readPhoto,
  renderPhotoRoom,
} from "./photoRoom";
import YourRoomStage, { type StageMode } from "./YourRoomStage";
import styles from "./interior.module.css";

type Swatch = { hex: string; name: string; code: string };

type Props = {
  /** The design tile in the colours on screen (SVG or PNG URL). */
  tileUrl: string;
  fileType: "svg" | "png";
  tileWidth: number;
  tileHeight: number;
  /** Picks/MTR: pixels of the design per metre of carpet. */
  picks: string;
  colors: Swatch[];
  /** Used in file names, e.g. the design number. */
  label: string;
};

const PREVIEW_PX = 320; // the 1 m × 1 m preview box
const YOUR_ROOM = "your-room";
const BRUSH_SIZES = [
  { label: "S", name: "Small", size: 18 },
  { label: "M", name: "Medium", size: 36 },
  { label: "L", name: "Large", size: 70 },
];
const MAX_UNDO = 15;
const parseMetres = (v: string) => {
  const n = Number(v.replace(",", "."));
  return n >= 0.3 && n <= 50 ? n : null;
};

export default function InteriorView({ tileUrl, fileType, tileWidth, tileHeight, picks, colors, label }: Props) {
  const picksNum = Number(picks) > 0 ? Number(picks) : null;
  const pxPerMetre = picksNum ?? FALLBACK_PIXELS_PER_METRE;
  const metresW = tileWidth / pxPerMetre;
  const metresH = tileHeight / pxPerMetre;

  const [roomId, setRoomId] = useState(ROOMS[0].id);
  const [showRooms, setShowRooms] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [views, setViews] = useState<Record<string, { full: string; thumb: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [working, setWorking] = useState<null | "download" | "share">(null);

  const assets = useRef<{ tex: Texture; rooms: Map<string, HTMLImageElement> } | null>(null);
  const [tex, setTex] = useState<Texture | null>(null);
  const isYourRoom = roomId === YOUR_ROOM;
  const room = ROOMS.find((r) => r.id === roomId) ?? null;

  // "Your room": the customer's own photo. It stays on their device; nothing is uploaded.
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [quad, setQuad] = useState<Quad>(defaultQuad);
  const [bends, setBends] = useState<Bends>(noBends);
  // The design's direction on the floor: quarter turns plus a fine turn of up to ±45°.
  const [quarter, setQuarter] = useState(0);
  const [fineTurn, setFineTurn] = useState(0);
  const [turning, setTurning] = useState(false);
  const angle = quarter * 90 + fineTurn;
  const angleLabel = `${((Math.round(angle) % 360) + 360) % 360}°`;
  const [areaInput, setAreaInput] = useState({ width: "2", length: "3" });
  const [mode, setMode] = useState<StageMode>("corners");
  // Furniture brush: painted areas show the photo in front of the carpet.
  const [mask, setMask] = useState<HTMLCanvasElement | null>(null);
  const [maskVersion, setMaskVersion] = useState(0);
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1].size);
  const [restore, setRestore] = useState(false);
  const undo = useRef<ImageData[]>([]);
  const [undoCount, setUndoCount] = useState(0);
  const [yourThumb, setYourThumb] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const areaWidth = parseMetres(areaInput.width);
  const areaLength = parseMetres(areaInput.length);
  const area: Area | null = areaWidth && areaLength ? { width: areaWidth, length: areaLength } : null;
  const photoAspect = photo ? photo.width / photo.height : 1;
  const quadOk = isValidQuad(quad, photoAspect) && isSimpleOutline(outline(quad, bends), photoAspect);

  async function onPhotoChosen(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setNote(null);
    try {
      const p = await readPhoto(file);
      setPhoto(p);
      setMask(makeMask(p));
      undo.current = [];
      setUndoCount(0);
      setMaskVersion(0);
      setQuad(defaultQuad());
      setBends(noBends());
      setQuarter(0);
      setFineTurn(0);
      setMode("corners");
      setRoomId(YOUR_ROOM);
      setZoom(1);
    } catch {
      setNote("That photo couldn't be opened. Please use a JPEG or PNG photo.");
    } finally {
      setPhotoBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  // Free the previous thumbnail when a new one replaces it.
  useEffect(() => () => {
    if (yourThumb) URL.revokeObjectURL(yourThumb);
  }, [yourThumb]);

  // Load the rooms and the design, then draw every room (on screen size and as a thumbnail).
  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    (async () => {
      try {
        const [tile, ...roomImgs] = await Promise.all([loadImage(tileUrl), ...ROOMS.map((r) => loadImage(r.src))]);
        if (cancelled) return;
        // Sharpest the carpet gets: nearest floor, at full photo size.
        // (Customer photos are usually close-ups, so allow for at least 1000 px per metre.)
        const nearest = Math.max(1000, ...ROOMS.map((r) => (r.height - r.horizonY) / r.cameraHeight));
        const scale = fileType === "svg" ? Math.min(4, Math.max(1, nearest / pxPerMetre)) : 1;
        const tex = makeTexture(tile, tileWidth, tileHeight, pxPerMetre, scale);
        const rooms = new Map(ROOMS.map((r, i) => [r.id, roomImgs[i]]));
        assets.current = { tex, rooms };
        setTex(tex);

        for (const r of ROOMS) {
          // Give the browser a moment between rooms so the page stays responsive.
          await new Promise((res) => setTimeout(res, 0));
          if (cancelled) return;
          const fit = Math.min(1, 1600 / r.width, 1600 / r.height);
          const full = await toUrl(renderRoom(r, rooms.get(r.id)!, tex, Math.round(r.width * fit)), "image/jpeg", 0.9);
          const thumb = await toUrl(renderRoom(r, rooms.get(r.id)!, tex, 420), "image/jpeg", 0.85);
          urls.push(full, thumb);
          if (cancelled) return;
          setViews((v) => ({ ...v, [r.id]: { full, thumb } }));
        }
      } catch {
        if (!cancelled) setError("Couldn't prepare the interior view. Please try again.");
      }
    })();
    return () => {
      cancelled = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [tileUrl, fileType, tileWidth, tileHeight, pxPerMetre]);

  /** The current room at the photo's full size, as a JPEG. */
  async function fullImage(): Promise<Blob> {
    const a = assets.current;
    if (!a) throw new Error("not ready");
    let canvas: HTMLCanvasElement | null = null;
    if (isYourRoom) {
      canvas = photo && area ? renderPhotoRoom(photo, quad, bends, area, a.tex, photo.width, angle) : null;
      if (canvas && photo) drawFurniture(canvas.getContext("2d")!, canvas.width, canvas.height, photo, mask);
    } else if (room) {
      canvas = renderRoom(room, a.rooms.get(room.id)!, a.tex, room.width);
    }
    if (!canvas) throw new Error("not ready");
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.92));
  }

  const roomName = isYourRoom ? "Your room" : room!.name;
  const fileName = `${label.replace(/[^\w.-]+/g, "-")}-${roomId}.jpg`;

  async function download() {
    setWorking("download");
    setNote(null);
    try {
      const blob = await fullImage();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      setNote("Couldn't create the image. Please try again.");
    } finally {
      setWorking(null);
    }
  }

  async function share() {
    setWorking("share");
    setNote(null);
    try {
      const blob = await fullImage();
      const file = new File([blob], fileName, { type: "image/jpeg" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${label} · ${roomName}` });
      } else if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        // Clipboards take PNG images.
        const png = await createImageBitmap(blob).then((bmp) => {
          const c = document.createElement("canvas");
          c.width = bmp.width;
          c.height = bmp.height;
          c.getContext("2d")!.drawImage(bmp, 0, 0);
          return new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error())), "image/png"));
        });
        await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
        setNote("Image copied. Paste it into an email or chat to share it.");
      } else {
        await download();
        setNote("Sharing isn't available in this browser, so the image was downloaded instead.");
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") setNote("Couldn't share the image. Try Download instead.");
    } finally {
      setWorking(null);
    }
  }

  // Drag to move around when zoomed in.
  const viewer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const uniqueColors = useMemo(() => {
    const seen = new Set<string>();
    return colors.filter((c) => (seen.has(c.hex) ? false : (seen.add(c.hex), true)));
  }, [colors]);

  function onStroke(phase: "start" | "end") {
    if (!mask) return;
    if (phase === "start") {
      undo.current.push(mask.getContext("2d")!.getImageData(0, 0, mask.width, mask.height));
      if (undo.current.length > MAX_UNDO) undo.current.shift();
      setUndoCount(undo.current.length);
    } else {
      setMaskVersion((v) => v + 1);
    }
  }

  function undoStroke() {
    const last = undo.current.pop();
    if (!mask || !last) return;
    mask.getContext("2d")!.putImageData(last, 0, 0);
    setUndoCount(undo.current.length);
    setMaskVersion((v) => v + 1);
  }

  function clearBrush() {
    if (!mask) return;
    onStroke("start");
    mask.getContext("2d")!.clearRect(0, 0, mask.width, mask.height);
    setMaskVersion((v) => v + 1);
  }

  // Space in the viewer, for fitting the customer's photo.
  const [box, setBox] = useState({ width: 800, height: 600 });
  useEffect(() => {
    const el = viewer.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      setBox({
        width: Math.max(100, el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)),
        height: Math.max(100, el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)),
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const current = isYourRoom ? (photo && area && quadOk && tex ? { full: "", thumb: yourThumb ?? "" } : undefined) : views[roomId];

  return (
    <div className={`${styles.wrap} ${showRooms ? "" : styles.roomsHidden}`}>
      <aside className={styles.side}>
        <div
          className={styles.metre}
          role="img"
          aria-label={`The design over 1 metre by 1 metre`}
          style={{
            backgroundImage: `url("${tileUrl}")`,
            backgroundSize: `${metresW * PREVIEW_PX}px ${metresH * PREVIEW_PX}px`,
          }}
        />
        <p className={styles.metreLabel}>Preview (1 m x 1 m)</p>
        <p className={styles.scaleNote}>
          {picksNum
            ? `One repeat is ${fmt(metresW)} × ${fmt(metresH)} m (${picksNum} picks per metre).`
            : "Picks/MTR isn't set for this design, so the size is estimated."}
        </p>
        <ul className={styles.swatches}>
          {uniqueColors.map((c) => (
            <li key={c.hex}>
              <span className={styles.swatch} style={{ background: c.hex }} aria-hidden="true" />
              <span className={styles.swatchName}>{c.name}</span>
              <span className={styles.swatchCode}>{c.code}</span>
            </li>
          ))}
        </ul>
      </aside>

      <div className={styles.toolbar}>
        <button
          type="button"
          className={styles.tool}
          aria-label={showRooms ? "Hide rooms" : "Show rooms"}
          aria-expanded={showRooms}
          onClick={() => setShowRooms((v) => !v)}
        >
          <MenuIcon />
        </button>
        <div className={styles.tools}>
          <button type="button" className={styles.tool} aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(4, z + 0.5))} disabled={zoom >= 4}>
            <ZoomIcon plus />
          </button>
          <button type="button" className={styles.tool} aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} disabled={zoom <= 1}>
            <ZoomIcon />
          </button>
          <button type="button" className={styles.tool} aria-label="Share image" onClick={share} disabled={!current || working !== null}>
            <ShareIcon />
          </button>
          <button type="button" className={styles.tool} aria-label="Download image" onClick={download} disabled={!current || working !== null}>
            <DownloadIcon />
          </button>
        </div>
      </div>

      {showRooms && (
        <nav className={styles.rooms} aria-label="Change room">
          <h2 className={styles.roomsTitle}>Change Room</h2>
          <ul>
            {ROOMS.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className={`${styles.roomButton} ${r.id === roomId ? styles.roomActive : ""}`}
                  aria-pressed={r.id === roomId}
                  aria-label={`${r.name}, floor ${floorSizeLabel(r)}`}
                  onClick={() => {
                    setRoomId(r.id);
                    setZoom(1);
                  }}
                >
                  {views[r.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={views[r.id].thumb} alt="" style={{ aspectRatio: `${r.width} / ${r.height}` }} />
                  ) : (
                    <span className={styles.thumbLoading} style={{ aspectRatio: `${r.width} / ${r.height}` }} />
                  )}
                  <span className={styles.roomCaption}>
                    {r.name} <span>· floor {floorSizeLabel(r)}</span>
                  </span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className={`${styles.roomButton} ${isYourRoom ? styles.roomActive : ""}`}
                aria-pressed={isYourRoom}
                aria-label={photo ? "Your room, your own photo" : "Your room: take or upload a photo of your floor"}
                disabled={photoBusy}
                onClick={() => {
                  if (!photo) fileInput.current?.click();
                  else {
                    setRoomId(YOUR_ROOM);
                    setZoom(1);
                  }
                }}
              >
                {photo && yourThumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={yourThumb} alt="" style={{ aspectRatio: `${photo.width} / ${photo.height}` }} />
                ) : (
                  <span className={styles.yourRoomEmpty}>
                    <CameraIcon />
                    <span>{photoBusy ? "Opening photo…" : photo ? "Mark the floor" : "Take or upload a photo"}</span>
                  </span>
                )}
                <span className={styles.roomCaption}>
                  Your room {area && photo ? <span>· area {fmt(area.width)} × {fmt(area.length)} m</span> : <span>· your own photo</span>}
                </span>
              </button>
            </li>
          </ul>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => onPhotoChosen(e.target.files?.[0])}
          />
        </nav>
      )}

      <div className={styles.viewerArea}>
      {isYourRoom && photo && (
        <div className={styles.placeBar}>
          {mode === "corners" ? (
            <>
              <p className={styles.placeHint}>
                Drag the 4 corners onto a floor area you know the size of: a rug, the tiles, or the floor between two walls.
                To follow a wall corner or an alcove, drag a <strong>+</strong> on an edge to add a point.
              </p>
              <div className={styles.placeFields}>
                <label>
                  Width <small>(left to right)</small>
                  <span>
                    <input
                      inputMode="decimal"
                      value={areaInput.width}
                      onChange={(e) => setAreaInput((a) => ({ ...a, width: e.target.value }))}
                      aria-invalid={!areaWidth}
                    />
                    m
                  </span>
                </label>
                <label>
                  Length <small>(front to back)</small>
                  <span>
                    <input
                      inputMode="decimal"
                      value={areaInput.length}
                      onChange={(e) => setAreaInput((a) => ({ ...a, length: e.target.value }))}
                      aria-invalid={!areaLength}
                    />
                    m
                  </span>
                </label>
                <button type="button" className={styles.placeDone} onClick={() => setMode("view")} disabled={!area || !quadOk}>
                  Lay carpet
                </button>
              </div>
              {(!area || !quadOk) && (
                <p className={styles.placeError} role="alert">
                  {!quadOk ? "The outline crosses itself. Drag the points back so the edges don't cross." : "Enter a width and length between 0.3 and 50 metres."}
                </p>
              )}
            </>
          ) : mode === "erase" ? (
            <>
              <p className={styles.placeHint}>
                Paint over furniture that stands on the carpet, like table legs or a sofa, to bring it back in front.
              </p>
              <div className={styles.brushTools}>
                <div className={styles.segmented} role="group" aria-label="Brush">
                  <button type="button" aria-pressed={!restore} onClick={() => setRestore(false)}>
                    Erase carpet
                  </button>
                  <button type="button" aria-pressed={restore} onClick={() => setRestore(true)}>
                    Restore carpet
                  </button>
                </div>
                <div className={styles.segmented} role="group" aria-label="Brush size">
                  {BRUSH_SIZES.map((b) => (
                    <button key={b.size} type="button" aria-pressed={brushSize === b.size} aria-label={`${b.name} brush`} title={`${b.name} brush`} onClick={() => setBrushSize(b.size)}>
                      <span className={styles.sizeDot} style={{ width: 6 + b.size / 6, height: 6 + b.size / 6 }} />
                    </button>
                  ))}
                </div>
                <button type="button" className={styles.placeLink} onClick={undoStroke} disabled={!undoCount}>
                  Undo
                </button>
                <button type="button" className={styles.placeLink} onClick={clearBrush}>
                  Clear all
                </button>
                <button type="button" className={styles.placeDone} onClick={() => setMode("view")}>
                  Done
                </button>
              </div>
            </>
          ) : (
            <div className={styles.placeSummary}>
              <p>
                <strong>Your room</strong> · carpet area {fmt(area!.width)} × {fmt(area!.length)} m
              </p>
              <div>
                <button type="button" className={styles.placeLink} onClick={() => setMode("corners")}>
                  Adjust corners
                </button>
                <button type="button" className={styles.placeLink} onClick={() => setMode("erase")}>
                  Erase furniture
                </button>
                <button type="button" className={styles.placeLink} onClick={() => fileInput.current?.click()} disabled={photoBusy}>
                  New photo
                </button>
              </div>
            </div>
          )}
          {mode !== "erase" && area && quadOk && (
            <div className={styles.direction} role="group" aria-label="Design direction">
              <span className={styles.directionLabel}>
                Design direction{" "}
                <output className={styles.turnValue} aria-live="polite">
                  {angleLabel}
                </output>
              </span>
              <span className={styles.turnControls}>
                <button
                  type="button"
                  className={styles.turnButton}
                  aria-label="Turn the design 90° anticlockwise"
                  title="Turn 90° anticlockwise"
                  onClick={() => setQuarter((q) => (q + 3) % 4)}
                >
                  <TurnIcon flip />
                </button>
                <input
                  type="range"
                  className={styles.turnSlider}
                  min={-45}
                  max={45}
                  step={1}
                  value={fineTurn}
                  aria-label="Fine turn"
                  aria-valuetext={angleLabel}
                  onChange={(e) => setFineTurn(Number(e.target.value))}
                  onPointerDown={() => setTurning(true)}
                  onPointerUp={() => setTurning(false)}
                  onPointerCancel={() => setTurning(false)}
                  onBlur={() => setTurning(false)}
                />
                <button
                  type="button"
                  className={styles.turnButton}
                  aria-label="Turn the design 90° clockwise"
                  title="Turn 90° clockwise"
                  onClick={() => setQuarter((q) => (q + 1) % 4)}
                >
                  <TurnIcon />
                </button>
                {angle !== 0 && (
                  <button
                    type="button"
                    className={styles.placeLink}
                    onClick={() => {
                      setQuarter(0);
                      setFineTurn(0);
                    }}
                  >
                    Reset
                  </button>
                )}
              </span>
            </div>
          )}
        </div>
      )}
      <div
        ref={viewer}
        className={`${styles.viewer} ${zoom > 1 ? styles.viewerZoomed : ""}`}
        onPointerDown={(e) => {
          if (zoom <= 1 || !viewer.current) return;
          drag.current = { x: e.clientX, y: e.clientY, left: viewer.current.scrollLeft, top: viewer.current.scrollTop };
          viewer.current.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current || !viewer.current) return;
          viewer.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
          viewer.current.scrollTop = drag.current.top - (e.clientY - drag.current.y);
        }}
        onPointerUp={() => (drag.current = null)}
      >
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : isYourRoom && photo && mask ? (
          tex ? (
            <YourRoomStage
              photo={photo}
              quad={quad}
              onQuad={setQuad}
              bends={bends}
              onBends={setBends}
              angle={angle}
              live={turning}
              area={area}
              tex={tex}
              mode={mode}
              mask={mask!}
              maskVersion={maskVersion}
              brush={{ size: brushSize, restore }}
              onStroke={onStroke}
              box={box}
              zoom={zoom}
              label={label}
              onThumb={(c) =>
                c.toBlob((b) => b && setYourThumb(URL.createObjectURL(b)), "image/jpeg", 0.85)
              }
            />
          ) : (
            <p className={styles.loading} role="status">
              Laying the carpet…
            </p>
          )
        ) : current && room ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={current.full}
            alt={`${label} as carpet in the ${room.name.toLowerCase()}`}
            className={styles.render}
            style={{ height: `${zoom * 100}%`, aspectRatio: `${room.width} / ${room.height}` }}
            draggable={false}
          />
        ) : (
          <p className={styles.loading} role="status">
            Laying the carpet…
          </p>
        )}
        {(note || working) && (
          <p className={styles.note} role="status">
            {working === "download" ? "Preparing the full-size image…" : working === "share" ? "Preparing the image…" : note}
          </p>
        )}
      </div>
      </div>
    </div>
  );
}

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

function toUrl(canvas: HTMLCanvasElement, type: string, quality: number): Promise<string> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("encode"))), type, quality)
  );
}


function MenuIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
    </svg>
  );
}

function ZoomIcon({ plus }: { plus?: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <path d="M19 19l6.5 6.5M8 12h8" strokeLinecap="round" />
      {plus && <path d="M12 8v8" strokeLinecap="round" />}
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="19.5" cy="5.5" r="3" />
      <circle cx="6" cy="13" r="3" />
      <circle cx="19.5" cy="20.5" r="3" />
      <path d="M8.7 11.5l8.1-4.5M8.7 14.5l8.1 4.5" />
    </svg>
  );
}

function TurnIcon({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <path d="M20 4v5h-5" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.6l1.4-2h7l1.4 2h2.6A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5Z" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3.6" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M14 3v15m-6-6 6 6 6-6M3 17v5a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3v-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
