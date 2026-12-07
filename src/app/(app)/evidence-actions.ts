"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/workers";
import {
  reuseEvidence,
  retireEvidence,
  setCompanyBookSharing,
  uploadEvidence,
} from "@/server/evidence";
import type { FormState } from "@/components/action-form";

const date = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : null;
};

export async function uploadEvidenceAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const file = fd.get("file");
  if (!(file instanceof File)) return { error: "Elige un archivo." };
  try {
    await uploadEvidence(ctx, {
      itemId: String(fd.get("itemId")),
      file,
      issuedAt: date(fd.get("issuedAt")),
      expiresAt: date(fd.get("expiresAt")),
      note: String(fd.get("note") ?? ""),
    });
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Documento cargado. Queda pendiente de revisión." };
}

export async function retireEvidenceAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    await retireEvidence(
      ctx,
      String(fd.get("versionId")),
      String(fd.get("reason") ?? ""),
    );
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Documento retirado. Queda en el historial." };
}

export async function shareBookAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const share = fd.get("share") === "1";
  try {
    await setCompanyBookSharing(ctx, String(fd.get("relationshipId")), share);
  } catch (e) {
    if (e instanceof AccessDenied)
      return {
        error: "Solo el administrador de la empresa puede autorizarlo.",
      };
    throw e;
  }
  revalidatePath("/", "layout");
  return {
    ok: share
      ? "Autorizado: la mandante puede ver tus documentos legales."
      : "Autorización retirada.",
  };
}

export async function reuseEvidenceAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    await reuseEvidence(ctx, {
      itemId: String(fd.get("itemId")),
      sourceVersionId: String(fd.get("sourceVersionId")),
    });
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return {
    ok: "Documento reutilizado. Queda pendiente de revisión por esta mandante.",
  };
}
