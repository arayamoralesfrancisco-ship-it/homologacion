"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { changePassword } from "@/server/admin";
import { ValidationError } from "@/server/workers";
import {
  confirmMfaEnrollment,
  disableMfa,
  MfaError,
  startMfaEnrollment,
} from "@/server/auth/mfa";
import { SESSION_COOKIE, hashToken } from "@/server/auth/session";
import type { FormState } from "@/components/action-form";

export async function changePasswordAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  if (fd.get("next") !== fd.get("confirm"))
    return { error: "Las contraseñas nuevas no coinciden." };
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  try {
    await changePassword(
      ctx,
      String(fd.get("current") ?? ""),
      String(fd.get("next") ?? ""),
      token ? hashToken(token) : undefined,
    );
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  return {
    ok: "Contraseña cambiada. Cerramos tus sesiones en otros dispositivos.",
  };
}

export async function startMfaAction() {
  const { user } = await requireAccess();
  await startMfaEnrollment(user.id);
  revalidatePath("/cuenta");
}

export type MfaState = FormState & { codes?: string[] };

export async function confirmMfaAction(
  _: MfaState,
  fd: FormData,
): Promise<MfaState> {
  const { user } = await requireAccess();
  try {
    const codes = await confirmMfaEnrollment(
      user.id,
      String(fd.get("code") ?? ""),
    );
    return { ok: "Verificación en dos pasos activada.", codes };
  } catch (e) {
    if (e instanceof MfaError) return { error: e.message };
    throw e;
  }
}

export async function disableMfaAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { user } = await requireAccess();
  try {
    await disableMfa(
      user.id,
      String(fd.get("password") ?? ""),
      String(fd.get("code") ?? ""),
    );
  } catch (e) {
    if (e instanceof MfaError) return { error: e.message };
    throw e;
  }
  revalidatePath("/cuenta");
  return { ok: "Verificación en dos pasos desactivada." };
}
