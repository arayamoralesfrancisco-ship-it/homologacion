"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/workers";
import { approveDocument, askClient, saveDocumentContent } from "@/server/service";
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
    return "Aprobado y entregado. El cliente ya fue avisado.";
  });
}

export async function askClientAction(_: FormState, fd: FormData) {
  const { ctx } = await requireAccess();
  return guarded(async () => {
    await askClient(ctx, String(fd.get("requestId")), String(fd.get("text") ?? ""));
    return "Pregunta enviada. El cliente fue avisado.";
  });
}
