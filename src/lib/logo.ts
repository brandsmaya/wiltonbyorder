/** Customer logos: PNG, at most 150 × 50 px (shown in the header instead of the Wilton logo). */
export const LOGO_MAX_WIDTH = 150;
export const LOGO_MAX_HEIGHT = 50;
export const LOGO_MAX_BYTES = 256 * 1024;

/** Reads a PNG's size from its header, or null if the bytes aren't a PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || sig.some((b, i) => bytes[i] !== b)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The first chunk must be IHDR: width and height follow its type.
  if (String.fromCharCode(...bytes.subarray(12, 16)) !== "IHDR") return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

export const logoUrl = (userId: string, version: number) => `/api/logo/${userId}?v=${version}`;
