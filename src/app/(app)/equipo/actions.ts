"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/company";
import { addDocument, approveDocument, askClient, attachSignedFile, closeRequest, saveDocumentContent } from "@/server/service";
import type { FormState } from "@/components/action-form";

async function guarded(fn: () => Promise<string>): Promise<FormState> {
  try {
    const ok = await fn();
    revalidatePath("/equipo", "layout");
    return { ok };
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    if (e instanceof AccessDenied) return { error: "Esta acción es solo para el equipo de Homologa Prevención." };
    throw e;
  }
}

export async function saveContentAction(_: FormState, fd: FormData) {
  const { ctx } = await requireAccess();
  return guarded(async () => `Guardado como versión ${await saveDocumentContent(ctx, String(fd.get("id")), String(fd.get("content") ?? ""))}.`);
}

export async function approveAction(_: FormState, fd: FormData) {
  const { ctx } = await requireAccess();
  return guarded(async () => {
    await approveDocument(ctx, String(fd.get("id")));
    return "Entregado. El cliente ya fue avisado y puede descargarlo.";
  });
}

export async function attachSignedAction(_: FormState, fd: FormData) {
  const { ctx } = await requireAccess();
  const file = fd.get("file");
  return guarded(async () => `Documento firmado adjunto (archivo ${await attachSignedFile(ctx, String(fd.get("id")), file instanceof File ? file : null)}). Revísalo y entrégalo.`);
}

export async function askClientAction(_: FormState, fd: FormData) {
  const { ctx } = await requireAccess();
  return guarded(async () => {
    await askClient(ctx, String(fd.get("requestId")), String(fd.get("text") ?? ""));
    return "Pregunta enviada. El cliente fue avisado.";
  });
}

export async function addDocumentAction(_: FormState, fd: FormData) {
  const { ctx } = await requireAccess();
  return guarded(async () => {
    await addDocument(ctx, String(fd.get("requestId")), String(fd.get("code") ?? ""), String(fd.get("title") ?? ""));
    return "Documento agregado. Ábrelo para revisar el borrador y adjuntar el firmado.";
  });
}

export async function closeRequestAction(_: FormState, fd: FormData) {
  const { ctx } = await requireAccess();
  return guarded(async () => {
    await closeRequest(ctx, String(fd.get("requestId")), String(fd.get("text") ?? ""));
    return "Solicitud cerrada. El cliente fue avisado.";
  });
}
