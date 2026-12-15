import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  MAX_FILE_BYTES,
  saveFile,
  sniffFileType,
  svgSafetyProblem,
  sweepOldDrafts,
} from "@/lib/design-files";

/** Step 1 of New Design: stores the uploaded file as a draft until the design is saved. */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (session.role !== "admin") return NextResponse.json({ error: "Only admins can upload designs." }, { status: 403 });

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "The upload didn't arrive. Please try again." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Choose an SVG or PNG file." }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "The file is larger than 10 MB." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const fileType = sniffFileType(bytes);
  if (!fileType) {
    return NextResponse.json({ error: "Only SVG and PNG files are supported." }, { status: 415 });
  }
  if (fileType === "svg") {
    const problem = svgSafetyProblem(new TextDecoder().decode(bytes));
    if (problem) return NextResponse.json({ error: problem }, { status: 422 });
  }

  try {
    await sweepOldDrafts().catch((err) => console.error("sweepOldDrafts failed", err));
    const id = await saveFile(bytes, {
      filename: file.name || `design.${fileType}`,
      fileType,
      draft: true,
      uploadedBy: session.email,
    });
    return NextResponse.json({ fileId: String(id), fileType });
  } catch (err) {
    console.error("Design upload failed", err);
    return NextResponse.json({ error: "Couldn't store the file. Please try again." }, { status: 500 });
  }
}
