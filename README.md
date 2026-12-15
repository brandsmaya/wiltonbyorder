# Wilton Weavers — web app

Next.js 16 (App Router, TypeScript) + MongoDB (Mongoose).

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and set:
   - `MONGODB_URI`: a local MongoDB (`mongodb://127.0.0.1:27017/wilton`) or a MongoDB Atlas connection string
   - `SESSION_SECRET`: a random string of at least 32 characters
3. Create a user: `npm run create-user -- someone@example.com "their-password" "Their Name"`
   (add `admin` as a fourth argument for an admin account)
4. Start the dev server: `npm run dev`, then open http://localhost:3000

## What's here

| Path | Purpose |
| --- | --- |
| `src/app/(auth)/layout.tsx` | Shared card layout (pattern background, logo, image, support footer) |
| `src/app/(auth)/login` | Login screen |
| `src/app/(auth)/forgot-password` | Forget Password screen |
| `src/lib/auth-actions.ts` | Server actions: login, logout, password-reset request |
| `src/lib/session.ts` | Signed JWT session cookie (`jose`) |
| `src/lib/db.ts` | Cached Mongoose connection |
| `src/models/User.ts` | User model |
| `src/proxy.ts` | Sends signed-out visitors to `/login` |
| `src/app/page.tsx` | Placeholder home page after sign-in |

Users can sign in with their email or their username. Accounts are created by
support (there's no self sign-up), which matches the footer on the login screen.

The password-reset request stores a one-hour token. Emails are not sent yet: in
development the reset link is printed to the server console.
