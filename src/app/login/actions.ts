"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { login } from "@/server/auth/login";
import { SESSION_COOKIE, revokeSession } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { getCurrentUser } from "@/server/auth/current";

export type LoginState = { error?: string; email?: string };

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: "Revisa tu correo y contraseña.", email };

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const result = await login(parsed.data.email, parsed.data.password, ip);

  if (!result.ok) {
    return {
      error:
        result.reason === "locked"
          ? "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo."
          : "Correo o contraseña incorrectos.",
      email,
    };
  }

  await setSessionCookie(result.token, result.expiresAt);
  redirect("/");
}

async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function logoutAction() {
  const store = await cookies();
  const user = await getCurrentUser();
  await revokeSession(store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
  if (user) await audit({ action: "LOGOUT", actorUserId: user.id, entityType: "user", entityId: user.id });
  redirect("/login");
}
