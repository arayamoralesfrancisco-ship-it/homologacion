"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { login } from "@/server/auth/login";
import { completeLoginChallenge } from "@/server/auth/mfa";
import { SESSION_COOKIE, revokeSession } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { getCurrentUser } from "@/server/auth/current";

export type LoginState = { error?: string; email?: string; expired?: boolean };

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

  if (!result.ok && result.reason === "mfa") {
    (await cookies()).set(MFA_COOKIE, result.challengeToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/login",
      expires: result.expiresAt,
    });
    redirect("/login/verificacion");
  }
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

const MFA_COOKIE = "hs_mfa";

async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function verifyCodeAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const store = await cookies();
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const result = await completeLoginChallenge(store.get(MFA_COOKIE)?.value, String(formData.get("code") ?? "").slice(0, 20), ip);
  if (!result.ok) {
    if (result.reason === "invalid") return { error: "El código no es correcto." };
    store.delete({ name: MFA_COOKIE, path: "/login" });
    return { error: result.reason === "locked" ? "Demasiados intentos. Vuelve a ingresar tu contraseña." : "Pasó demasiado tiempo. Vuelve a ingresar tu contraseña.", expired: true };
  }
  store.delete({ name: MFA_COOKIE, path: "/login" });
  await setSessionCookie(result.token, result.expiresAt);
  redirect("/");
}

export async function logoutAction() {
  const store = await cookies();
  const user = await getCurrentUser();
  await revokeSession(store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
  if (user) await audit({ action: "LOGOUT", actorUserId: user.id, entityType: "user", entityId: user.id });
  redirect("/login");
}
