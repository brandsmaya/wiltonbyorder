import { Schema, type InferSchemaType, type Model } from "mongoose";
import { defineModel } from "@/lib/define-model";

/**
 * A customer's own version of a collection design (My Library): new colours and
 * their own name. It is never shown in the admin Collection; admins see it from
 * the account's page. It keeps its own copy of the file, so it survives the
 * original design being changed or deleted.
 */
const userDesignSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    /** The collection design it started from (may since have been deleted). */
    sourceDesign: { type: Schema.Types.ObjectId, ref: "Design" },
    /** Copied from the source so details stay even if it is deleted. */
    sourceNumber: { type: String, trim: true },
    picksPerMeter: { type: Number },
    repeatSize: { type: String, trim: true },
    fileType: { type: String, enum: ["svg", "png"], required: true },
    originalFileId: { type: Schema.Types.ObjectId, required: true },
    renderFileId: { type: Schema.Types.ObjectId, required: true },
    width: { type: Number },
    height: { type: Number },
    colors: [
      new Schema(
        {
          original: { type: String, required: true },
          color: { type: Schema.Types.ObjectId, ref: "Color", required: true },
        },
        { _id: false }
      ),
    ],
  },
  { timestamps: true }
);

userDesignSchema.index({ owner: 1, updatedAt: -1 });
userDesignSchema.index({ originalFileId: 1 });
userDesignSchema.index({ renderFileId: 1 });
userDesignSchema.index({ "colors.color": 1 });

export type UserDesignDoc = InferSchemaType<typeof userDesignSchema>;

export const UserDesign: Model<UserDesignDoc> = defineModel<UserDesignDoc>("UserDesign", userDesignSchema);
