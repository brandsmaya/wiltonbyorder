"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FALLBACK_PIXELS_PER_METRE, ROOMS, type Room, floorSizeLabel } from "./rooms";
import { type Texture, loadImage, makeTexture, renderRoom } from "./renderRoom";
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
  onExit: () => void;
};

const PREVIEW_PX = 320; // the 1 m × 1 m preview box

export default function InteriorView({ tileUrl, fileType, tileWidth, tileHeight, picks, colors, label, onExit }: Props) {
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
  const room = ROOMS.find((r) => r.id === roomId)!;

  // Load the rooms and the design, then draw every room (on screen size and as a thumbnail).
  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    (async () => {
      try {
        const [tile, ...roomImgs] = await Promise.all([loadImage(tileUrl), ...ROOMS.map((r) => loadImage(r.src))]);
        if (cancelled) return;
        // Sharpest the carpet gets: nearest floor, at full photo size.
        const nearest = Math.max(...ROOMS.map((r) => (r.height - r.horizonY) / r.cameraHeight));
        const scale = fileType === "svg" ? Math.min(4, Math.max(1, nearest / pxPerMetre)) : 1;
        const tex = makeTexture(tile, tileWidth, tileHeight, pxPerMetre, scale);
        const rooms = new Map(ROOMS.map((r, i) => [r.id, roomImgs[i]]));
        assets.current = { tex, rooms };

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
  async function fullImage(r: Room): Promise<Blob> {
    const a = assets.current;
    if (!a) throw new Error("not ready");
    const canvas = renderRoom(r, a.rooms.get(r.id)!, a.tex, r.width);
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.92));
  }

  const fileName = `${label.replace(/[^\w.-]+/g, "-")}-${room.id}.jpg`;

  async function download() {
    setWorking("download");
    setNote(null);
    try {
      const blob = await fullImage(room);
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
      const blob = await fullImage(room);
      const file = new File([blob], fileName, { type: "image/jpeg" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${label} · ${room.name}` });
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

  const current = views[roomId];

  return (
    <div className={`${styles.wrap} ${showRooms ? "" : styles.roomsHidden}`}>
      <aside className={styles.side}>
        <button type="button" className={styles.exit} onClick={onExit}>
          Exit Interior View <CloseCircleIcon />
        </button>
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
          </ul>
        </nav>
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
        ) : current ? (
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
  );
}

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();

function toUrl(canvas: HTMLCanvasElement, type: string, quality: number): Promise<string> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("encode"))), type, quality)
  );
}

function CloseCircleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <circle cx="11" cy="11" r="10" />
      <path d="M8 8l6 6M14 8l-6 6" strokeLinecap="round" />
    </svg>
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

function DownloadIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M14 3v15m-6-6 6 6 6-6M3 17v5a3 3 0 0 0 3 3h16a3 3 0 0 0 3-3v-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
