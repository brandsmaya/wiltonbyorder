import { NextResponse } from "next/server";
import { customerFromSession } from "@/lib/customer";
import { saveUserDesign } from "@/lib/user-design-save";

/** Saves a new design to the signed-in customer's library (from a collection design, or a copy of their own). */
export async function POST(request: Request) {
  const customer = await customerFromSession();
  if (!customer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The form didn't arrive. Please try again." }, { status: 400 });
  }

  const fromDesign = String(form.get("fromDesign") ?? "");
  const copyOf = String(form.get("copyOf") ?? "");
  if (!fromDesign && !copyOf) return NextResponse.json({ error: "Nothing to save." }, { status: 400 });

  const result = await saveUserDesign(
    form,
    customer,
    fromDesign ? { kind: "fromCollection", designId: fromDesign } : { kind: "copy", userDesignId: copyOf }
  );
  if (!result.ok) {
    const { status, error, fieldErrors } = result;
    return NextResponse.json({ error, fieldErrors }, { status });
  }
  return NextResponse.json({ id: result.id }, { status: 201 });
}
