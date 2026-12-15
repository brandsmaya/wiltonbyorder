import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { customerCanReadFile, loadCustomer } from "@/lib/customer";
import { getFileInfo, openFileStream } from "@/lib/design-files";

/** Serves a stored design file (SVG or PNG): admins see all, customers only what they may see. */
export async function GET(_request: Request, ctx: RouteContext<"/api/design-files/[id]">) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const { id } = await ctx.params;
  const info = await getFileInfo(id);
  if (!info) return NextResponse.json({ error: "Not found." }, { status: 404 });
  // Draft uploads are only visible to admins (they are mid-way through New Design).
  if (info.metadata.draft && session.role !== "admin") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  // Customers only get files of designs in their libraries, or of their own designs.
  if (session.role !== "admin") {
    const customer = await loadCustomer(session.userId);
    if (!customer || !(await customerCanReadFile(customer, info.id))) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
  }

  const body = await openFileStream(info.id);
  return new Response(body, {
    headers: {
      "Content-Type": info.metadata.contentType ?? "application/octet-stream",
      "Content-Length": String(info.length),
      // File ids never change content, so browsers can keep them.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // Even if an SVG is opened directly, nothing in it can run.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    },
  });
}
