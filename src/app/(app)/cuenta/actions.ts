"use server";

import { cookies } from "next/headers";
import { requireAccess } from "@/server/auth/current";
import { changePassword } from "@/server/admin";
import { saveProfessionalProfile } from "@/server/professional";
import { AccessDenied } from "@/server/access";
import { revalidatePath } from "next/cache";
import { ValidationError } from "@/server/company";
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

export async function professionalProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ctx } = await requireAccess();
  const photo = fd.get("photo");
  try {
    await saveProfessionalProfile(ctx, { registry: String(fd.get("registry") ?? ""), photo: photo instanceof File ? photo : null });
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    if (e instanceof AccessDenied) return { error: "Solo el equipo profesional tiene esta ficha." };
    throw e;
  }
  revalidatePath("/cuenta");
  return { ok: "Guardado. Tus clientes ya ven tu nombre, tu foto y tu registro SEREMI." };
}
