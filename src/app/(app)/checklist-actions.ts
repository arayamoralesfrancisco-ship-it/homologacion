"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { decideApplicability, ValidationError } from "@/server/workers";
import { AccessDenied } from "@/server/access";
import type { FormState } from "@/components/action-form";

export async function decideAction(
  _: FormState,
  formData: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const raw = String(formData.get("outcome") ?? "");
  const outcome =
    raw === "AUTO"
      ? null
      : raw === "APLICA" || raw === "NO_APLICA" || raw === "REVISION"
        ? raw
        : undefined;
  if (outcome === undefined) return { error: "Elige una decisión." };
  try {
    await decideApplicability(
      ctx,
      String(formData.get("itemId")),
      outcome,
      String(formData.get("reason") ?? ""),
    );
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Decisión guardada." };
}
