import { Schema, type InferSchemaType, type Model } from "mongoose";
import { defineModel } from "@/lib/define-model";

const designColorSchema = new Schema(
  {
    /** Colour as found in the uploaded file, e.g. "#B39664". */
    original: { type: String, required: true },
    /** Company colour it was matched to. */
    color: { type: Schema.Types.ObjectId, ref: "Color", required: true },
  },
  { _id: false }
);

const designSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    number: { type: String, required: true, trim: true },
    /** Lower-cased design number, used to stop duplicates. */
    numberKey: { type: String, required: true, unique: true },
    picksPerMeter: { type: Number },
    repeatSize: { type: String, trim: true },
    libraries: [{ type: Schema.Types.ObjectId, ref: "Library" }],
    fileType: { type: String, enum: ["svg", "png"], required: true },
    /** The file as uploaded (GridFS id in the designFiles bucket). */
    originalFileId: { type: Schema.Types.ObjectId, required: true },
    /** The design recoloured with the matched company colours (GridFS id). */
    renderFileId: { type: Schema.Types.ObjectId, required: true },
    width: { type: Number },
    height: { type: Number },
    colors: [designColorSchema],
    active: { type: Boolean, default: true },
    createdBy: { type: String },
  },
  { timestamps: true }
);

designSchema.index({ libraries: 1, createdAt: -1 });
designSchema.index({ "colors.color": 1 });
// Used to check a customer may open a file (see lib/customer.ts).
designSchema.index({ originalFileId: 1 });
designSchema.index({ renderFileId: 1 });

export type DesignDoc = InferSchemaType<typeof designSchema>;

export const Design: Model<DesignDoc> =
  defineModel<DesignDoc>("Design", designSchema);
