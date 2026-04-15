/**
 * Thin server-side auth API used throughout the app.
 *
 * Consumers only need `getCurrentUser` / `requireUser`; the underlying
 * provider (Better Auth) is an implementation detail.
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./config";
import type { AuthUser } from "@/types/auth";

export async function getCurrentUser(): Promise<AuthUser | null> {
  const result = await auth.api.getSession({ headers: await headers() });
  if (!result?.user) return null;
  return {
    id: result.user.id,
    email: result.user.email,
    name: result.user.name,
  };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/login");
  }
  return user;
}
