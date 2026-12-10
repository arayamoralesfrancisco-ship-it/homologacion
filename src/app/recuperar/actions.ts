"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { requestPasswordReset } from "@/server/admin";
import type { FormState } from "@/components/action-form";

export async function requestResetAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = z.string().trim().email().max(254).safeParse(fd.get("email"));
  if (!email.success) return { error: "Escribe un correo válido." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  await requestPasswordReset(email.data, ip);
  return { ok: "Si ese correo está registrado, te enviamos un enlace. Revisa tu correo (también la carpeta de spam)." };
}
