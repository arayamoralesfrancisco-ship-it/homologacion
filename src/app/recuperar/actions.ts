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
  return { ok: "Listo. Si ese correo está registrado, avisamos al administrador de tu empresa y a Homologa Prevención. Te harán llegar un enlace para crear tu contraseña nueva." };
}
