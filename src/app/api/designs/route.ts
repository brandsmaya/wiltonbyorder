import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { saveDesignFromForm } from "@/lib/design-save";

/**
 * Saves a new design: from New Design, or "Save as new design" on a design's
 * page (the form then carries copyOf = the design it started from).
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (session.role !== "admin") return NextResponse.json({ error: "Only admins can add designs." }, { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The form didn't arrive. Please try again." }, { status: 400 });
  }

  const copyOf = String(form.get("copyOf") ?? "");
  const result = await saveDesignFromForm(form, session, copyOf ? { kind: "copy", sourceId: copyOf } : { kind: "create" });
  if (!result.ok) {
    const { status, error, fieldErrors } = result;
    return NextResponse.json({ error, fieldErrors }, { status });
  }
  return NextResponse.json({ id: result.id });
}
