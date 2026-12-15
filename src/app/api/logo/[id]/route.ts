import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

/** An account's logo. Only that account and admins can load it. */
export async function GET(_request: Request, ctx: RouteContext<"/api/logo/[id]">) {
  const session = await getSession();
  const { id } = await ctx.params;
  if (!session || (session.role !== "admin" && session.userId !== id) || !mongoose.isValidObjectId(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  await connectDB();
  const user = await User.findById(id).select({ logo: 1 }).lean<{ logo?: { data: { buffer: ArrayBuffer } | Buffer } | null }>();
  const raw = user?.logo?.data;
  if (!raw) return NextResponse.json({ error: "Not found." }, { status: 404 });
  // Lean documents give BSON Binary; take its bytes either way.
  const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from((raw as { buffer: ArrayBuffer }).buffer);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "image/png",
      // The URL carries the logo's version, so a new logo gets a new URL.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
