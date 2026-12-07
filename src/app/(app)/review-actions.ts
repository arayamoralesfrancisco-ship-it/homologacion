"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/workers";
import {
  decideHabilitation,
  respondToReview,
  reviewEvidence,
} from "@/server/review";
import type { FormState } from "@/components/action-form";

export async function reviewAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const outcome = String(fd.get("outcome") ?? "");
  if (
    outcome !== "APROBADO" &&
    outcome !== "OBSERVADO" &&
    outcome !== "RECHAZADO"
  )
    return { error: "Elige un resultado." };
  try {
    await reviewEvidence(ctx, {
      versionId: String(fd.get("versionId")),
      mandanteId: String(fd.get("mandanteId")),
      outcome,
      comment: String(fd.get("comment") ?? ""),
    });
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return {
    ok:
      outcome === "APROBADO"
        ? "Documento aprobado."
        : "Observación enviada a la empresa.",
  };
}

export async function habilitationAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const scope = String(fd.get("scope"));
  const outcome = String(fd.get("outcome"));
  if (
    (scope !== "ASIGNACION" && scope !== "EMPRESA") ||
    (outcome !== "HABILITADO" && outcome !== "NO_HABILITADO")
  ) {
    return { error: "Elige una decisión." };
  }
  try {
    await decideHabilitation(ctx, {
      scope,
      subjectId: String(fd.get("subjectId")),
      outcome,
      reason: String(fd.get("reason") ?? ""),
    });
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Decisión guardada." };
}

export async function respondAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    await respondToReview(ctx, {
      reviewId: String(fd.get("reviewId")),
      text: String(fd.get("text") ?? ""),
    });
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return {
    ok: "Respuesta enviada. La mandante volverá a revisar el documento.",
  };
}
