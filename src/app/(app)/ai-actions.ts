"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/workers";
import {
  decideSuggestion,
  requestSuggestion,
  setAiAssist,
} from "@/server/ai/assist";
import type { FormState } from "@/components/action-form";

async function run(fn: () => Promise<FormState>): Promise<FormState> {
  try {
    const r = await fn();
    revalidatePath("/", "layout");
    return r;
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
}

export async function aiSuggestAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    await requestSuggestion(ctx, String(fd.get("versionId")));
    return { ok: "Sugerencia lista. Revísala antes de usarla." };
  });
}

export async function aiDecideAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    const accept = fd.get("decision") === "accept";
    const r = await decideSuggestion(
      ctx,
      String(fd.get("suggestionId")),
      accept,
    );
    return {
      ok: accept
        ? r.applied.length
          ? "Datos confirmados y guardados."
          : "Confirmado. No había fechas vacías que completar."
        : "Sugerencia descartada.",
    };
  });
}

export async function aiToggleAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    const enabled = fd.get("enabled") === "1";
    await setAiAssist(ctx, String(fd.get("organizationId")), enabled);
    return {
      ok: enabled
        ? "Ayuda de IA activada para tu empresa."
        : "Ayuda de IA desactivada.",
    };
  });
}
