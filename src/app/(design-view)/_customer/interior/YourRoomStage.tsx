"use client";

import { useEffect, useRef, useState } from "react";
import {
  type Area,
  type Bends,
  CORNER_NAMES,
  type Photo,
  type Point,
  type Quad,
  drawFurniture,
  isSimpleOutline,
  isValidQuad,
  outline,
  renderPhotoRoom,
} from "./photoRoom";

/** Most shape points on one side of the area. */
const MAX_BENDS_PER_SIDE = 6;
import type { Texture } from "./renderRoom";
import styles from "./interior.module.css";

export type StageMode = "corners" | "erase" | "view";
export type Brush = { size: number; restore: boolean };

type Props = {
  photo: Photo;
  quad: Quad;
  onQuad: (q: Quad) => void;
  /** Extra shape points along the sides. */
  bends: Bends;
  onBends: (b: Bends) => void;
  area: Area | null;
  /** The design's direction on the floor, in degrees. */
  angle: number;
  /** Something outside is changing continuously (the direction slider): draw quickly. */
  live?: boolean;
  tex: Texture;
  mode: StageMode;
  /** Furniture mask (painted areas show the photo in front of the carpet). */
  mask: HTMLCanvasElement;
  /** Changes whenever the mask changes outside this stage (undo, clear, new photo). */
  maskVersion: number;
  brush: Brush;
  /** A brush stroke starts (save for undo) or ends (mask changed). */
  onStroke: (phase: "start" | "end") => void;
  /** Space available in the viewer (CSS pixels), before zoom. */
  box: { width: number; height: number };
  zoom: number;
  label: string;
  /** A small finished picture, for the room list. */
  onThumb: (canvas: HTMLCanvasElement) => void;
};

/** The customer's photo with the carpet on the marked floor, draggable corners and the furniture brush. */
export default function YourRoomStage(props: Props) {
  const { photo, quad, onQuad, bends, onBends, area, angle, live = false, tex, mode, mask, maskVersion, brush, onStroke, box, zoom, label, onThumb } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const carpetRef = useRef<HTMLCanvasElement | null>(null);
  // What's being dragged: "c2" = corner 2, "b1-0" = first shape point on side 1.
  const [dragging, setDragging] = useState<string | null>(null);
  // The shape point picked last, which can be removed.
  const [picked, setPicked] = useState<[number, number] | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const stroke = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef(0);
  const aspect = photo.width / photo.height;
  const valid = isValidQuad(quad, aspect) && isSimpleOutline(outline(quad, bends), aspect);

  // Fit the photo in the viewer, then apply zoom.
  const fit = Math.max(0.01, Math.min(box.width / photo.width, box.height / photo.height));
  const cssW = Math.round(photo.width * fit * zoom);
  const cssH = Math.round(photo.height * fit * zoom);

  const onThumbRef = useRef(onThumb);
  useEffect(() => {
    onThumbRef.current = onThumb;
  });

  /** Carpet picture + furniture in front (+ a tint over painted areas while erasing). */
  function compose() {
    const canvas = canvasRef.current, carpet = carpetRef.current;
    if (!canvas || !carpet) return;
    if (canvas.width !== carpet.width || canvas.height !== carpet.height) {
      canvas.width = carpet.width;
      canvas.height = carpet.height;
    }
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(carpet, 0, 0);
    drawFurniture(ctx, carpet.width, carpet.height, photo, mask);
    if (mode === "erase") {
      // Show what's been painted.
      const tint = document.createElement("canvas");
      tint.width = carpet.width;
      tint.height = carpet.height;
      const t = tint.getContext("2d")!;
      t.drawImage(mask, 0, 0, tint.width, tint.height);
      t.globalCompositeOperation = "source-in";
      t.fillStyle = "rgba(217, 149, 94, 0.35)";
      t.fillRect(0, 0, tint.width, tint.height);
      ctx.drawImage(tint, 0, 0);
    }
  }
  const composeRef = useRef(compose);
  useEffect(() => {
    composeRef.current = compose;
  });

  function makeThumb() {
    if (!area || !valid) return;
    const thumb = renderPhotoRoom(photo, quad, bends, area, tex, 420, angle);
    if (!thumb) return;
    drawFurniture(thumb.getContext("2d")!, thumb.width, thumb.height, photo, mask);
    onThumbRef.current(thumb);
  }
  const makeThumbRef = useRef(makeThumb);
  useEffect(() => {
    makeThumbRef.current = makeThumb;
  });

  // Redraw the carpet when the corners or size change: quickly while dragging, sharp when let go.
  const fast = dragging !== null || live;
  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const target = fast ? Math.min(900, cssW) : Math.min(1800, Math.max(cssW * dpr, 900));
      carpetRef.current = (area && renderPhotoRoom(photo, quad, bends, area, tex, target, angle)) ?? photoOnly(photo, target);
      composeRef.current();
      if (!fast) makeThumbRef.current();
    };
    const id = fast ? requestAnimationFrame(run) : window.setTimeout(run, 60);
    return () => {
      cancelled = true;
      if (fast) cancelAnimationFrame(id);
      else clearTimeout(id);
    };
  }, [photo, quad, bends, area, angle, tex, fast, cssW, valid]);

  // The mask changed from outside (undo, clear) or the mode changed: just recompose.
  useEffect(() => {
    composeRef.current();
  }, [maskVersion, mode]);
  useEffect(() => {
    if (maskVersion > 0) makeThumbRef.current();
  }, [maskVersion]);

  function toUnit(clientX: number, clientY: number) {
    const rect = stageRef.current!.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  }

  function paintTo(clientX: number, clientY: number) {
    const p = toUnit(clientX, clientY);
    const ctx = mask.getContext("2d")!;
    const x = p.x * mask.width, y = p.y * mask.height;
    const from = stroke.current ?? { x, y };
    ctx.save();
    ctx.globalCompositeOperation = brush.restore ? "destination-out" : "source-over";
    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#000";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = (brush.size / cssW) * mask.width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x + 0.01, y);
    ctx.stroke();
    ctx.restore();
    stroke.current = { x, y };
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => composeRef.current());
  }

  const pts = outline(quad, bends)
    .map(([x, y]) => `${x * photo.width},${y * photo.height}`)
    .join(" ");

  const setBend = (side: number, k: number, pt: Point) => {
    const next = bends.map((b) => b.map((q) => [...q] as Point)) as Bends;
    next[side][k] = pt;
    onBends(next);
  };
  const removeBend = (side: number, k: number) => {
    const next = bends.map((b) => [...b]) as Bends;
    next[side].splice(k, 1);
    onBends(next);
    setPicked(null);
  };
  // "+" handles halfway along every stretch of the outline, to add a shape point there.
  const midpoints: { side: number; k: number; at: Point }[] = [];
  quad.forEach((corner, side) => {
    if (bends[side].length >= MAX_BENDS_PER_SIDE) return;
    const run = [corner, ...bends[side], quad[(side + 1) % 4]];
    for (let k = 0; k < run.length - 1; k++) {
      midpoints.push({ side, k, at: [(run[k][0] + run[k + 1][0]) / 2, (run[k][1] + run[k + 1][1]) / 2] });
    }
  });
  const nudge = (e: React.KeyboardEvent, [x, y]: Point, set: (p: Point) => void) => {
    const step = e.shiftKey ? 0.02 : 0.005;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return false;
    e.preventDefault();
    set([Math.min(1, Math.max(0, x + d[0])), Math.min(1, Math.max(0, y + d[1]))]);
    return true;
  };

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      style={{ width: cssW, height: cssH }}
      onPointerMove={(e) => {
        const m = dragging?.match(/^b(\d)-(\d+)$/);
        if (!m || !stageRef.current?.hasPointerCapture(e.pointerId)) return;
        const p = toUnit(e.clientX, e.clientY);
        setBend(+m[1], +m[2], [p.x, p.y]);
      }}
      onPointerUp={(e) => {
        if (stageRef.current?.hasPointerCapture(e.pointerId)) {
          stageRef.current.releasePointerCapture(e.pointerId);
          setDragging(null);
        }
      }}
      onPointerDown={() => setPicked(null)}
    >
      <canvas ref={canvasRef} className={styles.stageCanvas} role="img" aria-label={`${label} as carpet in your photo`} />

      {mode === "erase" && (
        <div
          className={styles.paintLayer}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            onStroke("start");
            stroke.current = null;
            paintTo(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            const r = stageRef.current!.getBoundingClientRect();
            setCursor({ x: e.clientX - r.left, y: e.clientY - r.top });
            if (!stroke.current) return;
            e.stopPropagation();
            paintTo(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            if (!stroke.current) return;
            stroke.current = null;
            onStroke("end");
          }}
          onPointerCancel={() => {
            if (stroke.current) onStroke("end");
            stroke.current = null;
          }}
          onPointerLeave={() => setCursor(null)}
        >
          {cursor && (
            <span
              className={`${styles.brushRing} ${brush.restore ? styles.brushRestore : ""}`}
              style={{ left: cursor.x, top: cursor.y, width: brush.size, height: brush.size }}
            />
          )}
        </div>
      )}

      {mode === "corners" && (
        <>
          <svg className={styles.stageOverlay} viewBox={`0 0 ${photo.width} ${photo.height}`} preserveAspectRatio="none" aria-hidden="true">
            <polygon points={pts} className={styles.quadShadow} />
            <polygon points={pts} className={valid ? styles.quadLine : styles.quadLineBad} />
          </svg>
          {quad.map(([x, y], i) => (
            <button
              key={i}
              type="button"
              className={`${styles.handle} ${dragging === `c${i}` ? styles.handleActive : ""}`}
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
              aria-label={`${CORNER_NAMES[i]} corner. Use the arrow keys to move it.`}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDragging(`c${i}`);
                setPicked(null);
              }}
              onPointerMove={(e) => {
                if (dragging !== `c${i}`) return;
                e.stopPropagation();
                const p = toUnit(e.clientX, e.clientY);
                const next = quad.map((q) => [...q]) as Quad;
                next[i] = [p.x, p.y];
                onQuad(next);
              }}
              onPointerUp={() => setDragging(null)}
              onPointerCancel={() => setDragging(null)}
              onKeyDown={(e) =>
                nudge(e, [x, y], (pt) => {
                  const next = quad.map((q) => [...q]) as Quad;
                  next[i] = pt;
                  onQuad(next);
                })
              }
            >
              <span className={styles.handleDot} />
              <span className={styles.handleLabel}>{CORNER_NAMES[i]}</span>
            </button>
          ))}

          {dragging === null &&
            midpoints.map(({ side, k, at: [x, y] }) => (
              <button
                key={`m${side}-${k}`}
                type="button"
                className={styles.addHandle}
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                aria-label={`Add a shape point between ${CORNER_NAMES[side]} and ${CORNER_NAMES[(side + 1) % 4]}`}
                title="Add a point here"
                onPointerDown={(e) => {
                  // Insert the point and carry on dragging it.
                  e.stopPropagation();
                  e.preventDefault();
                  const next = bends.map((b) => [...b]) as Bends;
                  next[side].splice(k, 0, [x, y]);
                  onBends(next);
                  setPicked([side, k]);
                  setDragging(`b${side}-${k}`);
                  // Capture on the stage: this "+" disappears once the drag starts.
                  e.currentTarget.parentElement?.setPointerCapture(e.pointerId);
                }}
                onClick={(e) => {
                  // Keyboard: Enter/Space adds the point without dragging.
                  if (e.detail !== 0) return;
                  const next = bends.map((b) => [...b]) as Bends;
                  next[side].splice(k, 0, [x, y]);
                  onBends(next);
                  setPicked([side, k]);
                }}
              >
                <span aria-hidden="true">+</span>
              </button>
            ))}

          {bends.map((run, side) =>
            run.map(([x, y], k) => {
              const key = `b${side}-${k}`;
              const isPicked = picked?.[0] === side && picked?.[1] === k;
              return (
                <div key={key} className={styles.bend} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
                  <button
                    type="button"
                    className={`${styles.handle} ${styles.bendHandle} ${dragging === key || isPicked ? styles.handleActive : ""}`}
                    aria-label={`Shape point ${k + 1} between ${CORNER_NAMES[side]} and ${CORNER_NAMES[(side + 1) % 4]}. Arrow keys move it, Delete removes it.`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragging(key);
                      setPicked([side, k]);
                    }}
                    onPointerMove={(e) => {
                      if (dragging !== key) return;
                      e.stopPropagation();
                      const p = toUnit(e.clientX, e.clientY);
                      setBend(side, k, [p.x, p.y]);
                    }}
                    onPointerUp={() => setDragging(null)}
                    onPointerCancel={() => setDragging(null)}
                    onDoubleClick={() => removeBend(side, k)}
                    onFocus={() => setPicked([side, k])}
                    onKeyDown={(e) => {
                      if (e.key === "Delete" || e.key === "Backspace") {
                        e.preventDefault();
                        removeBend(side, k);
                        return;
                      }
                      nudge(e, [x, y], (pt) => setBend(side, k, pt));
                    }}
                  >
                    <span className={styles.handleDot} />
                  </button>
                  {isPicked && dragging === null && (
                    <button
                      type="button"
                      className={styles.bendRemove}
                      aria-label="Remove this shape point"
                      title="Remove point"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => removeBend(side, k)}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            }),
          )}
        </>
      )}
    </div>
  );
}

function photoOnly(photo: Photo, width: number): HTMLCanvasElement {
  const w = Math.round(Math.min(width, photo.width));
  const h = Math.round((photo.height * w) / photo.width);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.drawImage(photo.canvas, 0, 0, w, h);
  return c;
}
