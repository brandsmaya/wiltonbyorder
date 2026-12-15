import { Schema, type InferSchemaType, type Model } from "mongoose";
import { defineModel } from "@/lib/define-model";

const userSchema = new Schema(
  {
    name: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["customer", "admin"], default: "customer" },
    active: { type: Boolean, default: true },
    /** Libraries this account may see ("Account Permission"). Designs in other libraries stay hidden. */
    libraries: [{ type: Schema.Types.ObjectId, ref: "Library" }],
    /** Customer logo shown instead of the Wilton logo (PNG, at most 150 × 50 px). */
    logo: {
      type: new Schema(
        {
          data: { type: Buffer, required: true },
          width: { type: Number, required: true },
          height: { type: Number, required: true },
          updatedAt: { type: Date, required: true },
        },
        { _id: false }
      ),
      select: false,
    },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ libraries: 1 });

export type UserDoc = InferSchemaType<typeof userSchema>;

export const User: Model<UserDoc> =
  defineModel<UserDoc>("User", userSchema);
