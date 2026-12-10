import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { ValidationError } from "@/server/company";
import { cancelSubscription, handleProviderNotification, signPayload, simulateProvider, startCheckout, subscriptionState } from "@/server/billing";
import { POST as webhook } from "@/app/api/pagos/webhook/route";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);

beforeEach(async () => {
  s = await buildScenario();
});

async function checkoutX() {
  return startCheckout(await ctx(s.users.adminX.id), { payerOrgId: s.orgs.contratistaX.id, subscriberOrgId: s.orgs.contratistaX.id, planCode: "CONTRATISTA_BASICO" });
}

describe("Suscripciones (modo demo)", () => {
  it("el pago se confirma solo con una notificación firmada del proveedor", async () => {
    const tx = await checkoutX();
    let sub = await db.subscription.findFirstOrThrow();
    expect(sub.status).toBe("PAGO_PENDIENTE");
    // Una notificación sin firma válida no activa nada.
    const raw = JSON.stringify({ eventId: "evt_1", type: "payment.approved", providerRef: tx.providerRef, amountClp: tx.amountClp });
    expect((await handleProviderNotification(raw, "firma-falsa")).status).toBe(401);
    expect((await db.subscription.findFirstOrThrow()).status).toBe("PAGO_PENDIENTE");
    // Con firma válida, sí.
    expect((await handleProviderNotification(raw, signPayload(raw))).result).toBe("pagado");
    sub = await db.subscription.findFirstOrThrow();
    expect(sub.status).toBe("ACTIVA");
    expect(sub.currentPeriodEnd!.getTime()).toBeGreaterThan(Date.now());
    // La misma notificación otra vez no hace nada (idempotencia).
    expect((await handleProviderNotification(raw, signPayload(raw))).result).toMatch(/duplicado/);
    expect(await db.paymentEvent.count({ where: { signatureValid: true } })).toBe(1);
  });

  it("rechaza notificaciones con un monto distinto", async () => {
    const tx = await checkoutX();
    const raw = JSON.stringify({ eventId: "evt_2", type: "payment.approved", providerRef: tx.providerRef, amountClp: 1 });
    expect((await handleProviderNotification(raw, signPayload(raw))).result).toMatch(/monto/);
    expect((await db.paymentTransaction.findFirstOrThrow()).status).toBe("PENDIENTE");
  });

  it("repetir «pagar» no crea un segundo cobro; con suscripción vigente no se puede contratar otra", async () => {
    const a = await checkoutX();
    const b = await checkoutX();
    expect(b.id).toBe(a.id);
    await simulateProvider(await ctx(s.users.adminX.id), a.id, "payment.approved");
    await expect(checkoutX()).rejects.toThrow("vigente");
    // Otra empresa no puede pagar el mismo servicio (doble cobro).
    await expect(
      startCheckout(await ctx(s.users.adminA.id), { payerOrgId: s.orgs.mandanteA.id, subscriberOrgId: s.orgs.contratistaX.id, planCode: "CONTRATISTA_BASICO" }),
    ).rejects.toThrow("otra empresa");
  });

  it("una mandante puede pagar por una contratista vinculada, no por otra", async () => {
    const ca = await ctx(s.users.adminA.id);
    const tx = await startCheckout(ca, { payerOrgId: s.orgs.mandanteA.id, subscriberOrgId: s.orgs.contratistaY.id, planCode: "CONTRATISTA_PRO" });
    const sub = await db.subscription.findUniqueOrThrow({ where: { id: tx.subscriptionId } });
    expect([sub.payerOrgId, sub.subscriberOrgId]).toEqual([s.orgs.mandanteA.id, s.orgs.contratistaY.id]);
    await expect(
      startCheckout(await ctx(s.users.adminB.id), { payerOrgId: s.orgs.mandanteB.id, subscriberOrgId: s.orgs.contratistaY.id, planCode: "CONTRATISTA_PRO" }),
    ).rejects.toBeInstanceOf(AccessDenied);
    await expect(startCheckout(ca, { payerOrgId: s.orgs.mandanteA.id, subscriberOrgId: s.orgs.mandanteA.id, planCode: "CONTRATISTA_PRO" })).rejects.toBeInstanceOf(ValidationError);
    await expect(startCheckout(await ctx(s.users.evaluadorA.id), { payerOrgId: s.orgs.mandanteA.id, subscriberOrgId: s.orgs.mandanteA.id, planCode: "MANDANTE_GESTION" })).rejects.toBeInstanceOf(AccessDenied);
  });

  it("pago rechazado, cancelación al fin del período y reembolso", async () => {
    const cx = await ctx(s.users.adminX.id);
    const t1 = await checkoutX();
    await simulateProvider(cx, t1.id, "payment.rejected");
    expect((await db.subscription.findFirstOrThrow()).status).toBe("PAGO_FALLIDO");
    const t2 = await checkoutX();
    expect(t2.id).not.toBe(t1.id);
    await simulateProvider(cx, t2.id, "payment.approved");
    const sub = await db.subscription.findFirstOrThrow();
    await cancelSubscription(cx, sub.id);
    const after = await db.subscription.findFirstOrThrow();
    expect(after.status).toBe("ACTIVA");
    expect(after.cancelAtPeriodEnd).toBe(true);
    expect(subscriptionState(after, new Date(after.currentPeriodEnd!.getTime() + 1000))).toBe("CANCELADA");
    // Solo la plataforma reembolsa.
    await expect(simulateProvider(cx, t2.id, "payment.refunded")).rejects.toBeInstanceOf(AccessDenied);
    await db.user.update({ where: { id: s.users.sinEmpresa.id }, data: { isPlatformAdmin: true } });
    await simulateProvider(await ctx(s.users.sinEmpresa.id), t2.id, "payment.refunded");
    expect((await db.paymentTransaction.findUniqueOrThrow({ where: { id: t2.id } })).status).toBe("REEMBOLSADO");
  });

  it("el registro de notificaciones del proveedor no se puede alterar", async () => {
    const tx = await checkoutX();
    await simulateProvider(await ctx(s.users.adminX.id), tx.id, "payment.approved");
    const ev = await db.paymentEvent.findFirstOrThrow();
    await expect(db.paymentEvent.update({ where: { id: ev.id }, data: { result: "otro" } })).rejects.toThrow();
  });

  it("la ruta del webhook verifica la firma", async () => {
    const tx = await checkoutX();
    const raw = JSON.stringify({ eventId: "evt_w", type: "payment.approved", providerRef: tx.providerRef, amountClp: tx.amountClp });
    expect((await webhook(new Request("http://x/api/pagos/webhook", { method: "POST", body: raw }))).status).toBe(401);
    expect((await webhook(new Request("http://x/api/pagos/webhook", { method: "POST", body: raw, headers: { "x-demo-signature": signPayload(raw) } }))).status).toBe(200);
  });
});
