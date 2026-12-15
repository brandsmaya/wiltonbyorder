import "server-only";
import { Readable } from "node:stream";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";

/** Uploaded design files are stored in MongoDB GridFS, bucket "designFiles". */
const BUCKET = "designFiles";
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export type DesignFileType = "svg" | "png";

type FileMeta = {
  draft: boolean;
  contentType: string;
  fileType: DesignFileType;
  uploadedBy?: string;
};

async function bucket() {
  await connectDB();
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db!, { bucketName: BUCKET });
}

function filesCollection() {
  return mongoose.connection.db!.collection(`${BUCKET}.files`);
}

/** Works out whether the bytes are a PNG or an SVG. Returns null for anything else. */
export function sniffFileType(bytes: Uint8Array): DesignFileType | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "png";
  }
  const head = new TextDecoder().decode(bytes.subarray(0, 4096)).toLowerCase();
  if (/<svg[\s>]/.test(head)) return "svg";
  return null;
}

/**
 * Design SVGs are plain artwork. Refuse anything with scripts, event handlers
 * or embedded HTML, so an uploaded file can never run code.
 */
export function svgSafetyProblem(text: string): string | null {
  if (/<script[\s>]/i.test(text)) return "The SVG contains a script, which isn't allowed.";
  if (/<foreignObject[\s>]/i.test(text)) return "The SVG contains embedded HTML, which isn't allowed.";
  if (/\son[a-z]+\s*=/i.test(text)) return "The SVG contains event handlers, which aren't allowed.";
  if (/javascript:/i.test(text)) return "The SVG contains a javascript: link, which isn't allowed.";
  return null;
}

export async function saveFile(
  bytes: Uint8Array,
  { filename, fileType, draft, uploadedBy }: { filename: string; fileType: DesignFileType; draft: boolean; uploadedBy?: string }
) {
  const b = await bucket();
  const metadata: FileMeta = {
    draft,
    fileType,
    contentType: fileType === "svg" ? "image/svg+xml" : "image/png",
    uploadedBy,
  };
  const upload = b.openUploadStream(filename, { metadata });
  await new Promise<void>((resolve, reject) => {
    upload.on("finish", () => resolve());
    upload.on("error", reject);
    upload.end(Buffer.from(bytes));
  });
  return upload.id as mongoose.Types.ObjectId;
}

export async function getFileInfo(id: string) {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const doc = await filesCollection().findOne({ _id: new mongoose.Types.ObjectId(id) });
  if (!doc) return null;
  return {
    id: doc._id as mongoose.Types.ObjectId,
    length: doc.length as number,
    metadata: (doc.metadata ?? {}) as Partial<FileMeta>,
  };
}

export async function openFileStream(id: mongoose.Types.ObjectId): Promise<ReadableStream> {
  const b = await bucket();
  return Readable.toWeb(b.openDownloadStream(id)) as ReadableStream;
}

export async function readFileBytes(id: mongoose.Types.ObjectId): Promise<Uint8Array> {
  const b = await bucket();
  const chunks: Buffer[] = [];
  for await (const chunk of b.openDownloadStream(id)) chunks.push(chunk as Buffer);
  return new Uint8Array(Buffer.concat(chunks));
}

export async function markFileSaved(id: mongoose.Types.ObjectId) {
  await connectDB();
  await filesCollection().updateOne({ _id: id }, { $set: { "metadata.draft": false } });
}

export async function deleteFile(id: mongoose.Types.ObjectId) {
  const b = await bucket();
  await b.delete(id).catch(() => undefined);
}

/** Removes uploads that were never saved as a design (older than a day). */
export async function sweepOldDrafts() {
  await connectDB();
  const cutoff = new Date(Date.now() - DRAFT_TTL_MS);
  const old = await filesCollection()
    .find({ "metadata.draft": true, uploadDate: { $lt: cutoff } }, { projection: { _id: 1 } })
    .limit(50)
    .toArray();
  for (const f of old) await deleteFile(f._id as mongoose.Types.ObjectId);
}
