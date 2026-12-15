import "server-only";
import mongoose from "mongoose";
import { recolorSvg, svgSize, toHex } from "@/lib/design-colors";
import { MAX_FILE_BYTES, type DesignFileType, sniffFileType, svgSafetyProblem } from "@/lib/design-files";
import { Color } from "@/models/Color";

export type ColorChoice = { original: string; color: string };
export type ColorInfo = { hex: string; name: string; code: string };

/** Reads the "colors" field: [{ original: "#RRGGBB", color: "<company colour id>" }]. */
export function parseColorChoices(form: FormData): { choices: ColorChoice[]; error?: string } {
  let raw: { original?: unknown; color?: unknown }[] = [];
  try {
    const parsed = JSON.parse(String(form.get("colors") ?? "[]"));
    if (Array.isArray(parsed)) raw = parsed;
  } catch {
    raw = [];
  }
  const choices = raw
    .map((c) => ({ original: toHex(String(c?.original ?? "")), color: String(c?.color ?? "") }))
    .filter((c): c is ColorChoice => !!c.original);
  if (!choices.length) return { choices, error: "No colours were found in this design." };
  if (choices.some((c) => !mongoose.isValidObjectId(c.color))) return { choices, error: "Choose a colour for every colour in the design." };
  return { choices };
}

/** Looks up the chosen company colours. Null if any of them no longer exists. */
export async function loadColorInfo(choices: ColorChoice[]): Promise<Map<string, ColorInfo> | null> {
  const found = await Color.find({ _id: { $in: choices.map((c) => c.color) } })
    .select({ hex: 1, name: 1, code: 1 })
    .lean<{ _id: unknown; hex: string; name: string; code?: string }[]>();
  const map = new Map(found.map((c) => [String(c._id), { hex: c.hex.toUpperCase(), name: c.name, code: c.code ?? "" }]));
  return choices.every((c) => map.has(c.color)) ? map : null;
}

/**
 * Builds the recoloured file. SVGs are recoloured here; PNGs are recoloured in
 * the browser (it already has the pixels) and arrive as the "render" field.
 */
export async function buildRender(
  originalBytes: Uint8Array,
  fileType: DesignFileType,
  choices: ColorChoice[],
  colors: Map<string, ColorInfo>,
  form: FormData
): Promise<{ ok: true; bytes: Uint8Array; width?: number; height?: number } | { ok: false; status: number; error: string }> {
  let width = Number(form.get("width")) || undefined;
  let height = Number(form.get("height")) || undefined;
  if (fileType === "svg") {
    const svg = new TextDecoder().decode(originalBytes);
    const out = recolorSvg(svg, Object.fromEntries(choices.map((c) => [c.original, colors.get(c.color)!.hex])));
    const problem = svgSafetyProblem(out);
    if (problem) return { ok: false, status: 422, error: problem };
    const size = svgSize(svg);
    if (size) ({ width, height } = size);
    return { ok: true, bytes: new TextEncoder().encode(out), width, height };
  }
  const render = form.get("render");
  if (!(render instanceof File) || render.size === 0 || render.size > MAX_FILE_BYTES) {
    return { ok: false, status: 400, error: "The recoloured preview didn't arrive. Please try again." };
  }
  const bytes = new Uint8Array(await render.arrayBuffer());
  if (sniffFileType(bytes) !== "png") return { ok: false, status: 400, error: "The recoloured preview isn't a PNG." };
  return { ok: true, bytes, width, height };
}
