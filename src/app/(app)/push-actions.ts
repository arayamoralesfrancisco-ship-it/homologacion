"use server";

import { z } from "zod";
import { requireAccess } from "@/server/auth/current";
import { savePushSubscription } from "@/server/push";

const Sub = z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }) });

export async function savePushAction(raw: unknown) {
  const { user } = await requireAccess();
  const sub = Sub.safeParse(raw);
  if (!sub.success) return { error: "No se pudo activar los avisos." };
  await savePushSubscription(user.id, sub.data);
  return { ok: true };
}
