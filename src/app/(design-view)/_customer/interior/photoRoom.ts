import { type Texture, sampleTexture } from "./renderRoom";

/**
 * "Your room": the customer's own photo with the carpet laid on a floor area
 * they mark with four corners and whose real size they give.
 *
 * The four corners and the real size fix the floor's perspective (a
 * homography). Every photo pixel inside the area is traced back to a point on
 * the floor in metres, which picks the matching pixel of the repeating design,
 * so the design shows at true scale: Picks/MTR pixels = 1 metre.
 */

/** A corner as a fraction of the photo's width and height (0–1). */
export type Point = [number, number];
/** Far left, far right, near right, near left. */
export type Quad = [Point, Point, Point, Point];
export type Area = { width: number; length: number };

export type Photo = { canvas: HTMLCanvasElement; width: number; height: number };

export const CORNER_NAMES = ["Far left", "Far right", "Near right", "Near left"] as const;

/**
 * Extra shape points on each side of the area, so the carpet can follow a
 * floor that isn't a plain rectangle (a wall corner, an alcove…).
 * bends[i] lies on the side from corner i to corner i + 1, in order.
 * They only change the outline: the size and perspective come from the 4 corners.
 */
export type Bends = [Point[], Point[], Point[], Point[]];
export const noBends = (): Bends => [[], [], [], []];

/** The carpet's whole outline: the corners with the shape points between them. */
export function outline(quad: Quad, bends: Bends): Point[] {
  return quad.flatMap((c, i) => [c, ...bends[i]]);
}

/** True when the outline doesn't cross itself. */
export function isSimpleOutline(pts: Point[], aspect = 1): boolean {
  const n = pts.length;
  const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * aspect * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) * aspect;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      if (j === i || (j + 1) % n === i || j === (i + 1) % n) continue;
      const c = pts[j], d = pts[(j + 1) % n];
      const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
      if (d1 * d2 < 0 && d3 * d4 < 0) return false;
    }
  }
  return true;
}

/** A sensible starting area: a trapezoid on the lower part of the photo. */
export function defaultQuad(): Quad {
  return [
    [0.28, 0.6],
    [0.72, 0.6],
    [0.9, 0.93],
    [0.1, 0.93],
  ];
}

/** Largest photo side kept in memory; enough for a sharp download. */
const MAX_PHOTO_SIDE = 2400;

/** Reads a photo file (camera or gallery), upright and scaled down to a canvas. */
export async function readPhoto(file: File): Promise<Photo> {
  let source: ImageBitmap | HTMLImageElement;
  let url: string | null = null;
  try {
    source = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    url = URL.createObjectURL(file);
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("decode"));
      img.src = url!;
    });
  }
  try {
    const sw = "naturalWidth" in source ? source.naturalWidth : source.width;
    const sh = "naturalHeight" in source ? source.naturalHeight : source.height;
    if (!sw || !sh) throw new Error("empty");
    const k = Math.min(1, MAX_PHOTO_SIDE / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * k);
    canvas.height = Math.round(sh * k);
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return { canvas, width: canvas.width, height: canvas.height };
  } finally {
    if ("close" in source) source.close();
    if (url) URL.revokeObjectURL(url);
  }
}

/** True when the four corners make a proper four-sided shape (no crossed or folded sides). */
export function isValidQuad(q: Quad, aspect = 1): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4], [cx, cy] = q[(i + 2) % 4];
    const cross = (bx - ax) * aspect * (cy - by) - (by - ay) * (cx - bx) * aspect;
    if (Math.abs(cross) < 1e-4) return false;
    const s = Math.sign(cross);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

/**
 * Solves the homography taking photo pixels to floor metres from the four
 * corner pairs. Returns h0..h7 (h8 = 1), or null if the corners are degenerate.
 */
function solveHomography(src: [number, number][], dst: [number, number][]): number[] | null {
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [X, Y] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -x * X, -y * X, X]);
    A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]);
  }
  // Gaussian elimination with partial pivoting on the 8×9 augmented matrix.
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
    }
  }
  return A.map((row, i) => row[8] / row[i]);
}

/**
 * Draws the photo with the carpet laid on the marked area, `outWidth` pixels
 * wide. Returns null if the corners don't form a usable area.
 */
export function renderPhotoRoom(
  photo: Photo,
  quad: Quad,
  bends: Bends,
  area: Area,
  tex: Texture,
  outWidth: number,
  /** Turns the design on the floor, in degrees (clockwise seen from above). */
  angle = 0,
): HTMLCanvasElement | null {
  const W = Math.max(1, Math.round(Math.min(outWidth, photo.width)));
  const H = Math.max(1, Math.round((photo.height * W) / photo.width));
  const aspect = photo.width / photo.height;
  const shape = outline(quad, bends);
  if (!(area.width > 0 && area.length > 0) || !isValidQuad(quad, aspect) || !isSimpleOutline(shape, aspect)) return null;

  const corners = quad.map(([x, y]) => [x * W, y * H] as [number, number]);
  const L = area.length, Wm = area.width;
  // Near edge runs along the width; the sides run back along the length.
  const floorPts: [number, number][] = [[0, L], [Wm, L], [Wm, 0], [0, 0]];
  const h = solveHomography(corners, floorPts);
  if (!h) return null;
  const [h0, h1, h2, h3, h4, h5, h6, h7] = h;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo.canvas, 0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H);
  const px = img.data;

  // The room's light: a blurred copy of the photo, so shadows and bright
  // patches on the floor carry onto the carpet (but not the old floor's texture).
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(W / 12));
  small.height = Math.max(1, Math.round(H / 12));
  const sctx = small.getContext("2d")!;
  sctx.filter = "blur(1.5px)";
  sctx.drawImage(photo.canvas, 0, 0, small.width, small.height);
  const light = document.createElement("canvas");
  light.width = W;
  light.height = H;
  const lctx = light.getContext("2d", { willReadFrequently: true })!;
  lctx.imageSmoothingQuality = "high";
  lctx.drawImage(small, 0, 0, W, H);
  const lpx = lctx.getImageData(0, 0, W, H).data;

  // Where the carpet goes: the outline, filled with smooth (anti-aliased) edges.
  const pts = shape.map(([x, y]) => [x * W, y * H] as [number, number]);
  const cover = document.createElement("canvas");
  cover.width = W;
  cover.height = H;
  const cctx = cover.getContext("2d", { willReadFrequently: true })!;
  cctx.beginPath();
  pts.forEach(([x, y], i) => (i ? cctx.lineTo(x, y) : cctx.moveTo(x, y)));
  cctx.closePath();
  cctx.fillStyle = "#000";
  cctx.fill();
  const cpx = cctx.getImageData(0, 0, W, H).data;

  // The side of the horizon the floor is on, and the outline's bounding box.
  const cxm = corners.reduce((s, c) => s + c[0], 0) / 4, cym = corners.reduce((s, c) => s + c[1], 0) / 4;
  const wSign = Math.sign(h6 * cxm + h7 * cym + 1);
  const x0 = Math.max(0, Math.floor(Math.min(...pts.map((c) => c[0]))) - 1);
  const x1 = Math.min(W - 1, Math.ceil(Math.max(...pts.map((c) => c[0]))) + 1);
  const y0 = Math.max(0, Math.floor(Math.min(...pts.map((c) => c[1]))) - 1);
  const y1 = Math.min(H - 1, Math.ceil(Math.max(...pts.map((c) => c[1]))) + 1);

  // Average floor brightness, so the carpet keeps its own colour on average.
  let lumSum = 0, lumN = 0;
  for (let y = y0; y <= y1; y += 3) {
    for (let x = x0; x <= x1; x += 3) {
      const w = h6 * x + h7 * y + 1;
      if (w * wSign <= 0) continue;
      const i = (y * W + x) * 4;
      if (cpx[i + 3] < 128) continue;
      lumSum += 0.299 * lpx[i] + 0.587 * lpx[i + 1] + 0.114 * lpx[i + 2];
      lumN++;
    }
  }
  const avgLum = lumN ? Math.max(1, lumSum / lumN) : 128;

  const c = new Float32Array(3), tmp = new Float32Array(3);
  const ppm = tex.pxPerMetre;
  // The design is turned about the middle of the marked area.
  const rad = (angle * Math.PI) / 180;
  const cosA = Math.cos(rad), sinA = Math.sin(rad);
  const midX = Wm / 2, midY = L / 2;
  for (let y = y0; y <= y1; y++) {
    const py = y + 0.5;
    for (let x = x0; x <= x1; x++) {
      const pxc = x + 0.5;
      if (!cpx[(y * W + x) * 4 + 3]) continue;
      const w = h6 * pxc + h7 * py + 1;
      if (w * wSign <= 0) continue;
      const X = (h0 * pxc + h1 * py + h2) / w, Y = (h3 * pxc + h4 * py + h5) / w;

      // Floor metres per screen pixel, for the right mip level.
      const dXdx = (h0 - X * h6) / w, dXdy = (h1 - X * h7) / w;
      const dYdx = (h3 - Y * h6) / w, dYdy = (h4 - Y * h7) / w;
      const i = (y * W + x) * 4;
      const alpha = cpx[i + 3] / 255; // coverage of the outline (smooth edges)

      const rho = Math.max(Math.hypot(dXdx, dYdx), Math.hypot(dXdy, dYdy)) * ppm;
      const dx = X - midX, dy = Y - midY;
      const Xr = midX + cosA * dx - sinA * dy, Yr = midY + sinA * dx + cosA * dy;
      // (Turning doesn't change the texture footprint, so rho stays the same.)
      sampleTexture(tex, Xr * ppm, (L - Yr) * ppm, Math.log2(Math.max(rho, 1e-6)), c, tmp);

      const lum = 0.299 * lpx[i] + 0.587 * lpx[i + 1] + 0.114 * lpx[i + 2];
      const ratio = Math.min(1.35, Math.max(0.5, lum / avgLum));
      const shade = 1 + 0.7 * (ratio - 1);
      for (let k = 0; k < 3; k++) {
        const v = Math.min(255, c[k] * shade);
        px[i + k] = px[i + k] + (v - px[i + k]) * alpha;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/* ---------- Furniture brush ---------- */

/**
 * The furniture mask: where the customer has painted, the photo is drawn back
 * in front of the carpet (table legs, a sofa standing on the rug…).
 * Kept at up to 1200 px on the long side; it's softened when drawn.
 */
export function makeMask(photo: Photo): HTMLCanvasElement {
  const k = Math.min(1, 1200 / Math.max(photo.width, photo.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(photo.width * k));
  c.height = Math.max(1, Math.round(photo.height * k));
  return c;
}

/** Draws the photo through the mask onto `ctx` (a W × H picture of the room). */
export function drawFurniture(ctx: CanvasRenderingContext2D, W: number, H: number, photo: Photo, mask: HTMLCanvasElement | null) {
  if (!mask) return;
  const tmp = document.createElement("canvas");
  tmp.width = W;
  tmp.height = H;
  const t = tmp.getContext("2d")!;
  t.imageSmoothingQuality = "high";
  // A slightly soft brush edge, so the cut-out blends into the carpet.
  t.filter = `blur(${Math.max(0.6, W / 900)}px)`;
  t.drawImage(mask, 0, 0, W, H);
  t.filter = "none";
  t.globalCompositeOperation = "source-in";
  t.drawImage(photo.canvas, 0, 0, W, H);
  ctx.drawImage(tmp, 0, 0);
}
