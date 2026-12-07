"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/workers";
import { parseIntake, saveIntake } from "@/server/intake";
import type { FormState } from "@/components/action-form";

export async function saveIntakeAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ctx } = await requireAccess();
  const submit = fd.get("enviar") === "1";
  try {
    await saveIntake(ctx, String(fd.get("organizationId")), parseIntake(fd, submit), submit);
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return {
    ok: submit
      ? "¡Listo! Enviamos la información al equipo de prevención. Si algo cambia, puedes actualizarla aquí."
      : "Guardado como borrador. Puedes seguir cuando quieras.",
  };
}
