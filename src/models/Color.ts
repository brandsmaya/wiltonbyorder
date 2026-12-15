import { Schema, type InferSchemaType, type Model } from "mongoose";
import { defineModel } from "@/lib/define-model";

const colorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    hex: { type: String, required: true },
    /** Pantone code used in production, e.g. "16-1325 TCX". Stored upper-case. */
    code: { type: String, required: true, trim: true, unique: true },
    categories: [{ type: Schema.Types.ObjectId, ref: "ColorCategory" }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

colorSchema.index({ name: 1 });
colorSchema.index({ categories: 1 });

export type ColorDoc = InferSchemaType<typeof colorSchema>;

export const Color: Model<ColorDoc> =
  defineModel<ColorDoc>("Color", colorSchema);
