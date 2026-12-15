import { NextResponse } from "next/server";
import { customerFromSession } from "@/lib/customer";
import { deleteUserDesigns, saveUserDesign } from "@/lib/user-design-save";

/** Save Changes on one of the customer's own designs. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/my-designs/[id]">) {
  const customer = await customerFromSession();
  if (!customer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The form didn't arrive. Please try again." }, { status: 400 });
  }
  const { id } = await ctx.params;
  const result = await saveUserDesign(form, customer, { kind: "update", userDesignId: id });
  if (!result.ok) {
    const { status, error, fieldErrors } = result;
    return NextResponse.json({ error, fieldErrors }, { status });
  }
  return NextResponse.json({ id: result.id });
}

/** Delete one of the customer's own designs. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/my-designs/[id]">) {
  const customer = await customerFromSession();
  if (!customer) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { id } = await ctx.params;
  const deleted = await deleteUserDesigns({ ownerId: customer.id, id });
  if (!deleted) return NextResponse.json({ error: "This design is no longer in your library." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
