"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { deleteFile } from "@/lib/design-files";
import { SAMPLE_STATUSES } from "@/lib/sample-sizes";
import { SampleRequest } from "@/models/SampleRequest";

export async function setSampleRequestStatus(id: string, status: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!mongoose.isValidObjectId(id) || !SAMPLE_STATUSES.some((s) => s.id === status)) {
    return { ok: false, message: "That status isn't valid." };
  }
  await connectDB();
  const res = await SampleRequest.updateOne({ _id: id }, { $set: { status } });
  if (!res.matchedCount) return { ok: false, message: "This request no longer exists." };
  revalidatePath("/sample-requests", "layout");
  revalidatePath("/my-library/samples", "layout");
  return { ok: true };
}

export async function deleteSampleRequest(id: string): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!mongoose.isValidObjectId(id)) return { ok: false, message: "This request no longer exists." };
  await connectDB();
  const doc = await SampleRequest.findByIdAndDelete(id).lean<{ renderFileId: mongoose.Types.ObjectId }>();
  if (doc) await deleteFile(doc.renderFileId);
  revalidatePath("/sample-requests", "layout");
  revalidatePath("/my-library/samples", "layout");
  redirect("/sample-requests");
}
