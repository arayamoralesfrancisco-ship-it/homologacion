"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CLIENT_TYPES, registerAccount, type ClientType } from "@/server/registration";
import { createSession } from "@/server/auth/session";
import { setSessionCookie } from "@/server/auth/session-cookie";
import { ValidationError } from "@/server/workers";
import type { FormState } from "@/components/action-form";

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const type = String(fd.get("type") ?? "") as ClientType;
  if (!CLIENT_TYPES.includes(type)) return { error: "Elige si eres mandante, contratista o subcontratista." };
  if (fd.get("password") !== fd.get("confirm")) return { error: "Las contraseñas no coinciden." };
  if (fd.get("terms") !== "on") return { error: "Debes aceptar los términos y la política de privacidad." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  let userId: string;
  try {
    ({ userId } = await registerAccount(
      {
        type,
        name: String(fd.get("name") ?? "").slice(0, 120),
        email: String(fd.get("email") ?? "").slice(0, 254),
        password: String(fd.get("password") ?? "").slice(0, 200),
        legalName: String(fd.get("legalName") ?? "").slice(0, 200),
        rut: String(fd.get("rut") ?? "").slice(0, 20),
      },
      ip,
    ));
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  const { token, expiresAt } = await createSession(userId);
  await setSessionCookie(token, expiresAt);
  redirect("/?bienvenida=1");
}
