/**
 * Colour helpers shared by the browser (live preview) and the server (saving).
 * No DOM or Node APIs here, so the same code runs in both places.
 */

const NAMED: Record<string, string> = {
  white: "#FFFFFF",
  black: "#000000",
  red: "#FF0000",
  green: "#008000",
  blue: "#0000FF",
  yellow: "#FFFF00",
  orange: "#FFA500",
  purple: "#800080",
  gray: "#808080",
  grey: "#808080",
  silver: "#C0C0C0",
  maroon: "#800000",
  navy: "#000080",
  teal: "#008080",
  olive: "#808000",
  lime: "#00FF00",
  aqua: "#00FFFF",
  cyan: "#00FFFF",
  fuchsia: "#FF00FF",
  magenta: "#FF00FF",
  brown: "#A52A2A",
  pink: "#FFC0CB",
  beige: "#F5F5DC",
  ivory: "#FFFFF0",
  tan: "#D2B48C",
  gold: "#FFD700",
};

const to2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");

export function rgbToHex(r: number, g: number, b: number) {
  return `#${to2(r)}${to2(g)}${to2(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Turns any CSS colour we understand into "#RRGGBB"; null for none/url()/unknown. */
export function toHex(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (!v || v === "none" || v === "transparent" || v === "currentcolor" || v.startsWith("url(")) return null;
  if (NAMED[v]) return NAMED[v];
  let m = /^#([0-9a-f]{3})$/.exec(v);
  if (m) return `#${m[1].split("").map((c) => c + c).join("")}`.toUpperCase();
  m = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/.exec(v);
  if (m) return `#${m[1]}`.toUpperCase();
  m = /^rgba?\(\s*(\d+(?:\.\d+)?)%?\s*[, ]\s*(\d+(?:\.\d+)?)%?\s*[, ]\s*(\d+(?:\.\d+)?)%?/.exec(v);
  if (m) return rgbToHex(Number(m[1]), Number(m[2]), Number(m[3]));
  return null;
}

/* ------------------------------------------------------------------ */
/* SVG                                                                */
/* ------------------------------------------------------------------ */

// fill="…", stroke='…', stop-color="…", and the same inside style="" or <style>.
const COLOR_PROP = /\b(fill|stroke|stop-color|flood-color)(\s*=\s*["']|\s*:\s*)([^"';}>]+)/gi;

// Colours inside clip paths and masks don't show in the artwork (a clip path's
// fill is ignored), so they are left out of the palette and left untouched.
const HIDDEN_BLOCK = /<(clipPath|mask)\b[\s\S]*?<\/\1>/gi;

function visibleParts(svg: string): { text: string; visible: boolean }[] {
  const parts: { text: string; visible: boolean }[] = [];
  let last = 0;
  for (const m of svg.matchAll(HIDDEN_BLOCK)) {
    parts.push({ text: svg.slice(last, m.index), visible: true });
    parts.push({ text: m[0], visible: false });
    last = m.index! + m[0].length;
  }
  parts.push({ text: svg.slice(last), visible: true });
  return parts;
}

export type DetectedColor = { hex: string; weight: number };

/** Lists the colours used in an SVG, most used first. */
export function extractSvgColors(svg: string): DetectedColor[] {
  const counts = new Map<string, number>();
  for (const part of visibleParts(svg)) {
    if (!part.visible) continue;
    for (const m of part.text.matchAll(COLOR_PROP)) {
      const hex = toHex(m[3]);
      if (hex) counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
  return [...counts.entries()]
    .map(([hex, n]) => ({ hex, weight: n / total }))
    .sort((a, b) => b.weight - a.weight);
}

/** Replaces colours in an SVG. `map` keys and values are "#RRGGBB". */
export function recolorSvg(svg: string, map: Record<string, string>): string {
  return visibleParts(svg)
    .map((part) =>
      part.visible
        ? part.text.replace(COLOR_PROP, (whole, prop: string, sep: string, value: string) => {
            const hex = toHex(value);
            const target = hex ? map[hex] : undefined;
            if (!target) return whole;
            // Keep any trailing spaces that were part of the matched value.
            const trail = value.match(/\s*$/)?.[0] ?? "";
            return `${prop}${sep}${target}${trail}`;
          })
        : part.text
    )
    .join("");
}

/** Reads the drawing size from the root <svg> (width/height, else the viewBox). */
export function svgSize(svg: string): { width: number; height: number } | null {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0];
  if (!root) return null;
  const attr = (name: string) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(root)?.[1];
  const w = parseFloat(attr("width") ?? "");
  const h = parseFloat(attr("height") ?? "");
  if (w > 0 && h > 0 && !/%/.test(attr("width") ?? "")) return { width: w, height: h };
  const vb = attr("viewBox")?.split(/[\s,]+/).map(Number);
  if (vb && vb.length === 4 && vb[2] > 0 && vb[3] > 0) return { width: vb[2], height: vb[3] };
  return null;
}

/* ------------------------------------------------------------------ */
/* Raster (PNG) — works on RGBA pixel data                             */
/* ------------------------------------------------------------------ */

const dist2 = (a: [number, number, number], b: [number, number, number]) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/**
 * Finds the main colours of a raster image. Pixels are grouped into buckets,
 * small buckets (anti-aliasing, noise) are dropped and near-identical ones merged.
 */
export function extractPixelColors(data: Uint8ClampedArray, maxColors = 12): DetectedColor[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let opaque = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    opaque++;
    const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
    const b = buckets.get(key);
    if (b) {
      b.n++;
      b.r += data[i];
      b.g += data[i + 1];
      b.b += data[i + 2];
    } else buckets.set(key, { n: 1, r: data[i], g: data[i + 1], b: data[i + 2] });
  }
  if (!opaque) return [];

  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n);
  const merged: { rgb: [number, number, number]; n: number }[] = [];
  for (const b of sorted) {
    if (b.n / opaque < 0.005) break;
    const rgb: [number, number, number] = [b.r / b.n, b.g / b.n, b.b / b.n];
    const near = merged.find((m) => dist2(m.rgb, rgb) < 28 ** 2);
    if (near) near.n += b.n;
    else merged.push({ rgb, n: b.n });
  }
  return merged
    .sort((a, b) => b.n - a.n)
    .slice(0, maxColors)
    .map((m) => ({ hex: rgbToHex(...m.rgb), weight: m.n / opaque }));
}

/**
 * Recolours raster pixels in place. Each pixel is moved by the same amount as
 * its nearest palette colour, so soft edges and shading are kept.
 */
export function recolorPixels(data: Uint8ClampedArray, map: Record<string, string>) {
  const pairs = Object.entries(map).map(([from, to]) => {
    const f = hexToRgb(from);
    const t = hexToRgb(to);
    return { f, d: [t[0] - f[0], t[1] - f[1], t[2] - f[2]] as const };
  });
  if (!pairs.length) return;
  const cache = new Map<number, (typeof pairs)[number]>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    let best = cache.get(key);
    if (!best) {
      const px: [number, number, number] = [data[i], data[i + 1], data[i + 2]];
      best = pairs.reduce((a, b) => (dist2(b.f, px) < dist2(a.f, px) ? b : a));
      cache.set(key, best);
    }
    data[i] += best.d[0];
    data[i + 1] += best.d[1];
    data[i + 2] += best.d[2];
  }
}

/* ------------------------------------------------------------------ */
/* Matching to company colours                                         */
/* ------------------------------------------------------------------ */

function toLab(hex: string): [number, number, number] {
  const lin = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const x = (lin[0] * 0.4124 + lin[1] * 0.3576 + lin[2] * 0.1805) / 0.95047;
  const y = lin[0] * 0.2126 + lin[1] * 0.7152 + lin[2] * 0.0722;
  const z = (lin[0] * 0.0193 + lin[1] * 0.1192 + lin[2] * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** How different two colours look (CIE76 ΔE; under ~2.3 is hard to tell apart). */
export function colorDistance(a: string, b: string) {
  const la = toLab(a);
  const lb = toLab(b);
  return Math.sqrt((la[0] - lb[0]) ** 2 + (la[1] - lb[1]) ** 2 + (la[2] - lb[2]) ** 2);
}

/** Picks the company colour that looks closest to `hex`. */
export function nearestColor<T extends { hex: string }>(hex: string, options: T[]): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const o of options) {
    const d = colorDistance(hex, o.hex);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best;
}
