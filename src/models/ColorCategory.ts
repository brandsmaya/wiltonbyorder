import { Schema, type InferSchemaType, type Model } from "mongoose";
import { defineModel } from "@/lib/define-model";

const colorCategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    /** Lower-cased name, used to stop duplicates like "Reds" and "reds". */
    nameKey: { type: String, required: true, unique: true },
    hex: { type: String, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type ColorCategoryDoc = InferSchemaType<typeof colorCategorySchema>;

export const ColorCategory: Model<ColorCategoryDoc> =
  defineModel<ColorCategoryDoc>("ColorCategory", colorCategorySchema);
