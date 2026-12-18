import type { Room } from "./rooms";

/**
 * Draws a room with the design laid as wall-to-wall carpet on its floor.
 *
 * Scale: Picks/MTR is pixels per metre of carpet, so a 640 px tile at 320
 * picks covers 2 m. Each floor pixel is traced back through the room's camera
 * to a point on the floor (in metres), which picks the matching pixel of the
 * repeating design. Far away, smaller versions of the design (mipmaps) are
 * used so the pattern doesn't shimmer.
 */

export type Texture = {
  /** Mip levels: level 0 is full size, each next one half the size. */
  levels: { w: number; h: number; data: Uint8ClampedArray }[];
  /** Texture pixels per metre of carpet at level 0. */
  pxPerMetre: number;
};

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Couldn't load ${src}`));
    img.src = src;
  });
}

/**
 * Turns the (recoloured) design tile into a texture. `scale` > 1 draws SVGs
 * sharper than their own pixel size, which keeps close-up carpet crisp.
 */
export function makeTexture(tile: HTMLImageElement, tileW: number, tileH: number, pixelsPerMetre: number, scale: number): Texture {
  const s = Math.max(1, Math.min(scale, 4096 / Math.max(tileW, tileH)));
  const w = Math.max(1, Math.round(tileW * s));
  const h = Math.max(1, Math.round(tileH * s));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tile, 0, 0, w, h);
  const levels = [{ w, h, data: ctx.getImageData(0, 0, w, h).data }];

  // Each mip level averages 2×2 pixels of the one before (wrapping, as the tile repeats).
  while (levels.length < 12) {
    const prev = levels[levels.length - 1];
    if (prev.w === 1 && prev.h === 1) break;
    const nw = Math.max(1, prev.w >> 1);
    const nh = Math.max(1, prev.h >> 1);
    const out = new Uint8ClampedArray(nw * nh * 4);
    const sx = prev.w / nw;
    const sy = prev.h / nh;
    for (let y = 0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = Math.floor(y * sy); yy < Math.floor((y + 1) * sy); yy++) {
          for (let xx = Math.floor(x * sx); xx < Math.floor((x + 1) * sx); xx++) {
            const i = (yy * prev.w + xx) * 4;
            r += prev.data[i];
            g += prev.data[i + 1];
            b += prev.data[i + 2];
            n++;
          }
        }
        const o = (y * nw + x) * 4;
        out[o] = r / n;
        out[o + 1] = g / n;
        out[o + 2] = b / n;
        out[o + 3] = 255;
      }
    }
    levels.push({ w: nw, h: nh, data: out });
  }
  return { levels, pxPerMetre: pixelsPerMetre * s };
}

/** Reads a wrapped, bilinear-filtered colour from one mip level into out[0..2]. */
function sample(level: Texture["levels"][number], u: number, v: number, out: Float32Array) {
  const { w, h, data } = level;
  u = ((u % w) + w) % w;
  v = ((v % h) + h) % h;
  const x0 = Math.floor(u), y0 = Math.floor(v);
  const fx = u - x0, fy = v - y0;
  const x1 = x0 + 1 === w ? 0 : x0 + 1;
  const y1 = y0 + 1 === h ? 0 : y0 + 1;
  const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4, i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
  for (let c = 0; c < 3; c++) {
    const top = data[i00 + c] + (data[i10 + c] - data[i00 + c]) * fx;
    const bottom = data[i01 + c] + (data[i11 + c] - data[i01 + c]) * fx;
    out[c] = top + (bottom - top) * fy;
  }
}

/**
 * Colour of the carpet at texture position (u, v) in level-0 pixels, blending
 * the two mip levels around `lod` (log2 of texture pixels per screen pixel).
 */
export function sampleTexture(tex: Texture, u: number, v: number, lod: number, out: Float32Array, tmp: Float32Array) {
  const maxLevel = tex.levels.length - 1;
  const l = Math.min(maxLevel, Math.max(0, lod));
  const l0 = Math.floor(l), l1 = Math.min(maxLevel, l0 + 1), t = l - l0;
  const base = tex.levels[0], a = tex.levels[l0];
  sample(a, (u * a.w) / base.w, (v * a.h) / base.h, out);
  if (t > 0.01 && l1 !== l0) {
    const b = tex.levels[l1];
    sample(b, (u * b.w) / base.w, (v * b.h) / base.h, tmp);
    for (let c = 0; c < 3; c++) out[c] += (tmp[c] - out[c]) * t;
  }
}

/**
 * Renders the room at `outWidth` pixels wide onto a new canvas.
 * `roomImg` must be the loaded room photo.
 */
export function renderRoom(room: Room, roomImg: HTMLImageElement, tex: Texture, outWidth: number): HTMLCanvasElement {
  const k = outWidth / room.width;
  const W = Math.round(room.width * k);
  const H = Math.round(room.height * k);

  // Camera in output pixels.
  const f = room.focal * k;
  const yh = room.horizonY * k;
  const cx = room.centerX * k;
  const hc = room.cameraHeight;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  // Where the floor shows through: anything not fully covered by the photo.
  ctx.drawImage(roomImg, 0, 0, W, H);
  const roomAlpha = ctx.getImageData(0, 0, W, H).data;
  ctx.clearRect(0, 0, W, H);

  const floor = ctx.createImageData(W, H);
  const px = floor.data;
  const c0 = new Float32Array(3), c1 = new Float32Array(3);
  const maxLevel = tex.levels.length - 1;
  const base = tex.levels[0];
  const startY = Math.max(0, Math.floor(yh) + 1);

  for (let y = startY; y < H; y++) {
    // Distance along the floor (metres) for this row, and texture pixels per screen pixel.
    const z = (f * hc) / (y + 0.5 - yh);
    const texPerScreenPx = (z / f) * tex.pxPerMetre;
    const lod = Math.min(maxLevel, Math.max(0, Math.log2(texPerScreenPx)));
    const l0 = Math.floor(lod), l1 = Math.min(maxLevel, l0 + 1), t = lod - l0;
    const v = z * tex.pxPerMetre;
    // Gentle fall-off of light with distance, as in a real room.
    const shade = 0.8 + 0.2 * Math.exp(-z / 6);
    const a = tex.levels[l0], b = tex.levels[l1];
    // Level coordinates: level-0 pixels scaled to that level's size.
    const ax = a.w / base.w, ay = a.h / base.h, bx = b.w / base.w, by = b.h / base.h;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (roomAlpha[i + 3] === 255) continue;
      const u = ((x + 0.5 - cx) * z / f) * tex.pxPerMetre;
      sample(a, u * ax, v * ay, c0);
      if (t > 0.01 && l1 !== l0) {
        sample(b, u * bx, v * by, c1);
        for (let c = 0; c < 3; c++) c0[c] += (c1[c] - c0[c]) * t;
      }
      px[i] = c0[0] * shade;
      px[i + 1] = c0[1] * shade;
      px[i + 2] = c0[2] * shade;
      px[i + 3] = 255;
    }
  }
  ctx.putImageData(floor, 0, 0);

  // Soft contact shadow from the furniture onto the carpet, then the photo on top.
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.filter = `blur(${Math.max(2, Math.round(10 * k * (room.width / 1500)))}px) brightness(0)`;
  ctx.drawImage(roomImg, 0, Math.round(4 * k), W, H);
  ctx.restore();
  ctx.drawImage(roomImg, 0, 0, W, H);
  return canvas;
}
