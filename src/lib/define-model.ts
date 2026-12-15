import mongoose, { type Model, type Schema } from "mongoose";

/**
 * Registers a Mongoose model. In development the dev server reloads files but
 * Mongoose keeps models it already built, so a schema change (a new field)
 * would be silently ignored until a restart. Re-registering avoids that.
 */
export function defineModel<T>(name: string, schema: Schema): Model<T> {
  if (process.env.NODE_ENV !== "production" && mongoose.models[name]) {
    mongoose.deleteModel(name);
  }
  return (mongoose.models[name] ?? mongoose.model(name, schema)) as unknown as Model<T>;
}
