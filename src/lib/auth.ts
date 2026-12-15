import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, decryptSession } from "@/lib/session";

export async function getSession() {
  return decryptSession((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Use in admin pages and layouts: sends anyone who isn't an admin away. */
export async function requireAdmin() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/");
  return session;
}
