import { useEffect, useMemo, useState } from "react";
import {
  type DetectedColor,
  extractPixelColors,
  extractSvgColors,
  recolorPixels,
  recolorSvg,
  svgSize,
} from "@/lib/design-colors";

export type ColorOption = { id: string; name: string; hex: string; code: string; categoryIds: string[] };
export type CategoryOption = { id: string; name: string; hex: string };
export type LibraryOption = { id: string; name: string; slug: string };
export type FieldErrors = Partial<Record<"name" | "number" | "picks" | "repeatSize" | "libraries" | "colors", string>>;

/** A design file loaded in the browser: a fresh upload, or a saved design's file. */
export type DesignSource = {
  /** Draft upload id; null when this is the saved design's own file. */
  fileId: string | null;
  fileType: "svg" | "png";
  width: number;
  height: number;
  /** URL of the file as uploaded. */
  originalUrl: string;
  svgText?: string;
  pixels?: ImageData;
  detected: DetectedColor[];
};

export const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 4096 * 4096;

export function upload(file: File, onProgress: (p: number) => void) {
  return new Promise<{ fileId: string; fileType: "svg" | "png" }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/designs/upload");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      // Keep a little back for the server to store the file.
      if (e.lengthComputable) onProgress(Math.min(95, (e.loaded / e.total) * 95));
    };
    xhr.onload = () => {
      const data = xhr.response ?? {};
      if (xhr.status >= 200 && xhr.status < 300 && data.fileId) {
        onProgress(100);
        resolve(data);
      } else reject(new Error(data.error ?? "The upload failed. Please try again."));
    };
    xhr.onerror = () => reject(new Error("Couldn't reach the server. Check your connection and try again."));
    const body = new FormData();
    body.set("file", file);
    xhr.send(body);
  });
}

export function discardDraft(fileId: string) {
  fetch(`/api/designs/upload/${fileId}`, { method: "DELETE" }).catch(() => undefined);
}

export async function analyse(
  file: Blob,
  existingUrl?: string
): Promise<Omit<DesignSource, "fileId" | "fileType">> {
  const originalUrl = existingUrl ?? URL.createObjectURL(file);
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;

  if (!isPng) {
    const svgText = await file.text();
    if (!/<svg[\s>]/i.test(svgText)) {
      if (!existingUrl) URL.revokeObjectURL(originalUrl);
      throw new Error("This file isn't a valid SVG.");
    }
    const size = svgSize(svgText) ?? (await imageSize(originalUrl));
    return { originalUrl, svgText, detected: extractSvgColors(svgText), ...size };
  }

  const bitmap = await createImageBitmap(file);
  if (bitmap.width * bitmap.height > MAX_PIXELS) {
    if (!existingUrl) URL.revokeObjectURL(originalUrl);
    throw new Error("The image is too large. Use one up to 4096 × 4096 pixels.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    originalUrl,
    pixels,
    width: bitmap.width,
    height: bitmap.height,
    detected: extractPixelColors(pixels.data),
  };
}

function imageSize(url: string) {
  return new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 200, height: img.naturalHeight || 200 });
    img.onerror = () => resolve({ width: 200, height: 200 });
    img.src = url;
  });
}

/** Gives a URL of the design with `map` applied (and, for PNGs, the blob to save). */
export function useRecolored(design: DesignSource, map: Record<string, string>) {
  const key = JSON.stringify(map);
  const hasMap = key !== "{}";

  // SVG: recolouring is quick text replacement, so it runs during render.
  const svgUrl = useMemo(() => {
    if (!design.svgText || key === "{}") return null;
    const svg = recolorSvg(design.svgText, JSON.parse(key));
    return URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  }, [design, key]);
  useEffect(() => () => {
    if (svgUrl) URL.revokeObjectURL(svgUrl);
  }, [svgUrl]);

  // PNG: pixels are recoloured on a canvas, which finishes asynchronously.
  const [png, setPng] = useState<{ key: string; url: string; blob: Blob } | null>(null);
  const pngKey = `${design.fileId}:${key}`;
  useEffect(() => {
    if (!design.pixels || key === "{}") return;
    let cancelled = false;
    const copy = new ImageData(new Uint8ClampedArray(design.pixels.data), design.pixels.width, design.pixels.height);
    recolorPixels(copy.data, JSON.parse(key));
    const canvas = document.createElement("canvas");
    canvas.width = copy.width;
    canvas.height = copy.height;
    canvas.getContext("2d")!.putImageData(copy, 0, 0);
    canvas.toBlob((blob) => {
      if (cancelled || !blob) return;
      const url = URL.createObjectURL(blob);
      // Keep showing the previous version until this one is ready, then free it.
      setPng((prev) => {
        if (prev && prev.url !== url) URL.revokeObjectURL(prev.url);
        return { key: `${design.fileId}:${key}`, url, blob };
      });
    }, "image/png");
    return () => {
      cancelled = true;
    };
  }, [design, key]);

  if (!hasMap) return { url: design.originalUrl, pngBlob: null };
  if (design.svgText) return { url: svgUrl, pngBlob: null };
  return { url: png?.url ?? design.originalUrl, pngBlob: png?.key === pngKey ? png.blob : null };
}

