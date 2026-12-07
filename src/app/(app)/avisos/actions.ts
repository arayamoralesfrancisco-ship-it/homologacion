"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import {
  markRead,
  setPreference,
  NOTIFICATION_KINDS,
} from "@/server/notifications";
import type { FormState } from "@/components/action-form";

export async function markAllReadAction() {
  const { ctx } = await requireAccess();
  await markRead(ctx, "ALL");
  revalidatePath("/", "layout");
}

export async function preferencesAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  for (const kind of Object.keys(NOTIFICATION_KINDS))
    await setPreference(ctx, kind, fd.get(kind) === "on");
  revalidatePath("/avisos");
  return { ok: "Preferencias guardadas." };
}
