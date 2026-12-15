import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { deleteFile, getFileInfo } from "@/lib/design-files";

/** Discards a draft upload (when the admin picks a different file or cancels). */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/designs/upload/[id]">) {
  const session = await getSession();
  if (session?.role !== "admin") return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  const { id } = await ctx.params;
  const info = await getFileInfo(id);
  // Only drafts can be removed here; files of saved designs stay.
  if (info?.metadata.draft) await deleteFile(info.id);
  return new NextResponse(null, { status: 204 });
}
