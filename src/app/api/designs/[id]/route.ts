import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { deleteDesign, saveDesignFromForm } from "@/lib/design-save";

/** Save Changes on a design's page. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/designs/[id]">) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  if (session.role !== "admin") return NextResponse.json({ error: "Only admins can change designs." }, { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The form didn't arrive. Please try again." }, { status: 400 });
  }

  const { id } = await ctx.params;
  const result = await saveDesignFromForm(form, session, { kind: "update", designId: id });
  if (!result.ok) {
    const { status, error, fieldErrors } = result;
    return NextResponse.json({ error, fieldErrors }, { status });
  }
  return NextResponse.json({ id: result.id });
}

/** Delete Design. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/designs/[id]">) {
  const session = await getSession();
  if (session?.role !== "admin") return NextResponse.json({ error: "Only admins can delete designs." }, { status: 403 });

  const { id } = await ctx.params;
  const deleted = await deleteDesign(id);
  if (!deleted) return NextResponse.json({ error: "This design no longer exists." }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
