// Create (or update the password of) a user account.
// Usage: npm run create-user -- <email> <password> [name] [admin]
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const [email, password, name, role] = process.argv.slice(2);

if (!email || !password) {
  console.error("Usage: npm run create-user -- <email> <password> [name] [admin]");
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Add it to .env.local");
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);

const users = mongoose.connection.collection("users");
const passwordHash = await bcrypt.hash(password, 12);
const now = new Date();

await users.updateOne(
  { email: email.toLowerCase() },
  {
    $set: {
      passwordHash,
      active: true,
      role: role === "admin" ? "admin" : "customer",
      updatedAt: now,
      ...(name ? { name } : {}),
    },
    $setOnInsert: { email: email.toLowerCase(), createdAt: now },
  },
  { upsert: true }
);
await users.createIndex({ email: 1 }, { unique: true });

console.log(`User ${email.toLowerCase()} is ready.`);
await mongoose.disconnect();
