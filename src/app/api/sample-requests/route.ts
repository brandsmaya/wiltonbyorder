import { NextResponse } from "next/server";
import { customerFromSession } from "@/lib/customer";
import { createSampleRequest } from "@/lib/sample-requests";

/** A customer orders a sample of a design in the colours they chose. */
export async function POST(request: Request) {
  const customer = await customerFromSession();
  if (!customer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The form didn't arrive. Please try again." }, { status: 400 });
  }
  const result = await createSampleRequest(form, customer);
  if (!result.ok) {
    const { status, error, fieldErrors } = result;
    return NextResponse.json({ error, fieldErrors }, { status });
  }
  return NextResponse.json({ id: result.id }, { status: 201 });
}
