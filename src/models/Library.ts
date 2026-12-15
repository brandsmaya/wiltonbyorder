import { Schema, type InferSchemaType, type Model } from "mongoose";
import { defineModel } from "@/lib/define-model";

/**
 * A library groups designs (Geometric, Floral, …). Designs are assigned to a
 * library on upload, and later users will be given access per library.
 */
const librarySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    /** Lower-cased name, used to stop duplicates like "Floral" and "floral". */
    nameKey: { type: String, required: true, unique: true },
    /** URL-friendly name used in the Collection filter, e.g. "animal-print". */
    slug: { type: String, required: true, unique: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type LibraryDoc = InferSchemaType<typeof librarySchema>;

export const Library: Model<LibraryDoc> =
  defineModel<LibraryDoc>("Library", librarySchema);
