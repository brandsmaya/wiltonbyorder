import { Schema, type InferSchemaType, type Model } from "mongoose";
import { defineModel } from "@/lib/define-model";

/**
 * A customer's request for a sample of a design, with the colours they chose.
 * Everything is copied in, so the request stays exact even if the design,
 * its colours or the account change later.
 */
const sampleRequestSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: "User", required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    /** Where it was ordered from: a collection design or a design in the customer's library. */
    sourceKind: { type: String, enum: ["collection", "library"], required: true },
    sourceDesign: { type: Schema.Types.ObjectId, ref: "Design" },
    sourceUserDesign: { type: Schema.Types.ObjectId, ref: "UserDesign" },
    designName: { type: String, required: true },
    designNumber: { type: String },
    picksPerMeter: { type: Number },
    repeatSize: { type: String },
    size: { type: String, required: true },
    colors: [
      new Schema(
        {
          /** Colour in the design file. */
          original: { type: String, required: true },
          color: { type: Schema.Types.ObjectId, ref: "Color" },
          name: { type: String, required: true },
          code: { type: String },
          hex: { type: String, required: true },
        },
        { _id: false }
      ),
    ],
    /** The design as recoloured for this request (GridFS id). */
    fileType: { type: String, enum: ["svg", "png"], required: true },
    renderFileId: { type: Schema.Types.ObjectId, required: true },
    width: { type: Number },
    height: { type: Number },
    status: { type: String, enum: ["new", "in_progress", "dispatched", "cancelled"], default: "new" },
  },
  { timestamps: true }
);

sampleRequestSchema.index({ status: 1, createdAt: -1 });
sampleRequestSchema.index({ createdAt: -1 });
sampleRequestSchema.index({ renderFileId: 1 });

export type SampleRequestDoc = InferSchemaType<typeof sampleRequestSchema>;

export const SampleRequest: Model<SampleRequestDoc> = defineModel<SampleRequestDoc>("SampleRequest", sampleRequestSchema);
