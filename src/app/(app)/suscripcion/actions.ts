"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/company";
import {
  cancelSubscription,
  simulateProvider,
  startCheckout,
} from "@/server/billing";
import type { FormState } from "@/components/action-form";

export async function checkoutAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  let txId: string;
  try {
    const tx = await startCheckout(ctx, {
      payerOrgId: String(fd.get("payerOrgId")),
      subscriberOrgId: String(fd.get("subscriberOrgId")),
      planCode: String(fd.get("planCode")),
    });
    txId = tx.id;
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  redirect(`/suscripcion/pago-demo/${txId}`);
}

export async function simulateAction(fd: FormData) {
  const { ctx } = await requireAccess();
  const id = String(fd.get("txId"));
  const type =
    fd.get("result") === "approved" ? "payment.approved" : "payment.rejected";
  await simulateProvider(ctx, id, type);
  // El regreso NO confirma nada: la página de suscripción lee el estado guardado por la notificación del proveedor.
  redirect(`/suscripcion?cobro=${id}`);
}

export async function refundAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    const r = await simulateProvider(
      ctx,
      String(fd.get("txId")),
      "payment.refunded",
    );
    revalidatePath("/plataforma");
    return { ok: `Resultado: ${r.result}` };
  } catch (e) {
    if (e instanceof AccessDenied) return { error: e.message };
    throw e;
  }
}

export async function cancelAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    await cancelSubscription(ctx, String(fd.get("subscriptionId")));
  } catch (e) {
    if (e instanceof AccessDenied) return { error: e.message };
    throw e;
  }
  revalidatePath("/suscripcion");
  return {
    ok: "Suscripción cancelada. Si estaba pagada, sigue vigente hasta el fin del período.",
  };
}
