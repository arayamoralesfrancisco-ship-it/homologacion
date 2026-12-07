import "server-only";
import { createHmac, randomUUID, timingSafeEqual, createHash } from "node:crypto";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext } from "./access";
import { ValidationError } from "./workers";
import type { OrganizationKind, Prisma } from "@/generated/prisma/client";

/**
 * Suscripciones — MODO DEMO. No hay cobros reales: el «proveedor» es un simulador que se comporta
 * como uno real (envía una notificación firmada al servidor). El servidor solo activa un servicio
 * al recibir y verificar esa notificación; nunca por el regreso del navegador.
 *
 * SEPARACIÓN OBLIGATORIA: nada en este archivo cambia ni lee estados documentales, de homologación
 * ni de habilitación, y esos módulos no leen este. Un pago no aprueba nada.
 */

export const PROVIDER = "DEMO";

export const PLANS = {
  CONTRATISTA_BASICO: { name: "Contratista Básico", audience: "CONTRATISTA", priceClp: 29990, months: 1, description: "Gestión documental de la empresa y hasta 25 trabajadores." },
  CONTRATISTA_PRO: { name: "Contratista Pro", audience: "CONTRATISTA", priceClp: 59990, months: 1, description: "Trabajadores ilimitados e informes." },
  MANDANTE_GESTION: { name: "Mandante Gestión", audience: "MANDANTE", priceClp: 149990, months: 1, description: "Revisión, homologación y supervisión de contratistas." },
} as const satisfies Record<string, { name: string; audience: OrganizationKind; priceClp: number; months: number; description: string }>;

export type PlanCode = keyof typeof PLANS;

function webhookSecret() {
  const s = process.env.PAYMENT_WEBHOOK_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) throw new Error("Falta PAYMENT_WEBHOOK_SECRET.");
  return "secreto-de-pagos-solo-desarrollo";
}

export function signPayload(raw: string) {
  return createHmac("sha256", webhookSecret()).update(raw).digest("hex");
}

function addMonths(d: Date, n: number) {
  const r = new Date(d);
  r.setUTCMonth(r.getUTCMonth() + n);
  return r;
}

const RENEWAL_WINDOW_MS = 7 * 86400000;

function adminOf(ctx: AccessContext, orgId: string) {
  return ctx.memberships.some((m) => m.organizationId === orgId && m.role === "ORG_ADMIN");
}

// ---------- Lectura ----------

/** Estado comercial visible (una suscripción cancelada al fin del período sigue activa hasta esa fecha). */
export function subscriptionState(s: { status: string; currentPeriodEnd: Date | null; cancelAtPeriodEnd: boolean }, now = new Date()) {
  if (s.status === "ACTIVA" && s.currentPeriodEnd && s.currentPeriodEnd <= now) return s.cancelAtPeriodEnd ? "CANCELADA" : "VENCIDA";
  return s.status as "PAGO_PENDIENTE" | "ACTIVA" | "PAGO_FALLIDO" | "CANCELADA";
}

export async function getBillingView(ctx: AccessContext) {
  const adminOrgs = ctx.memberships.filter((m) => m.role === "ORG_ADMIN");
  const ids = adminOrgs.map((m) => m.organizationId);
  if (!ids.length) return null;
  const subscriptions = await db.subscription.findMany({
    where: { OR: [{ subscriberOrgId: { in: ids } }, { payerOrgId: { in: ids } }] },
    include: {
      subscriber: { select: { id: true, legalName: true } },
      payer: { select: { id: true, legalName: true } },
      transactions: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  // Contratistas vinculadas por las que una mandante puede pagar.
  const sponsorable = await db.contractorRelationship.findMany({
    where: { mandanteId: { in: ids }, status: "ACTIVA" },
    select: { mandanteId: true, contratista: { select: { id: true, legalName: true } } },
  });
  return { adminOrgs, subscriptions, sponsorable };
}

// ---------- Contratar ----------

export async function startCheckout(ctx: AccessContext, input: { payerOrgId: string; subscriberOrgId: string; planCode: string }) {
  if (!adminOf(ctx, input.payerOrgId)) throw new AccessDenied("Solo el administrador de la empresa que paga puede contratar.");
  const plan = PLANS[input.planCode as PlanCode];
  if (!plan) throw new ValidationError("Elige un plan.");
  const subscriber = await db.organization.findUnique({ where: { id: input.subscriberOrgId } });
  if (!subscriber) throw new AccessDenied();
  if (input.subscriberOrgId !== input.payerOrgId) {
    // Una mandante puede pagar el servicio de una contratista vinculada a ella.
    const rel = await db.contractorRelationship.findUnique({
      where: { mandanteId_contratistaId: { mandanteId: input.payerOrgId, contratistaId: input.subscriberOrgId } },
    });
    if (!rel || rel.status !== "ACTIVA") throw new AccessDenied("Solo puedes pagar por contratistas vinculadas a tu empresa.");
  }
  if (plan.audience !== subscriber.kind) throw new ValidationError("Ese plan no corresponde a este tipo de empresa.");

  const now = new Date();
  let open = await db.subscription.findFirst({ where: { subscriberOrgId: subscriber.id, status: { not: "CANCELADA" } } });
  if (open && subscriptionState(open, now) === "CANCELADA") {
    // Terminó el período de una suscripción cancelada: se cierra y se puede contratar de nuevo.
    await db.subscription.update({ where: { id: open.id }, data: { status: "CANCELADA" } });
    open = null;
  }
  let sub = open;
  let periodStart = now;
  if (open) {
    if (open.payerOrgId !== input.payerOrgId) throw new ValidationError("Esta empresa ya tiene una suscripción pagada por otra empresa. No se cobra dos veces el mismo servicio.");
    if (open.status === "ACTIVA" && open.currentPeriodEnd && open.currentPeriodEnd.getTime() - now.getTime() > RENEWAL_WINDOW_MS) {
      throw new ValidationError("Ya tiene una suscripción vigente. Podrás renovarla 7 días antes de que termine.");
    }
    if (open.status === "ACTIVA" && open.currentPeriodEnd && open.currentPeriodEnd > now) periodStart = open.currentPeriodEnd;
    if (open.planCode !== input.planCode && open.status !== "ACTIVA") {
      sub = await db.subscription.update({ where: { id: open.id }, data: { planCode: input.planCode } });
    }
  } else {
    sub = await db.subscription.create({
      data: { subscriberOrgId: subscriber.id, payerOrgId: input.payerOrgId, planCode: input.planCode, provider: PROVIDER, createdById: ctx.userId },
    });
  }
  const periodEnd = addMonths(periodStart, plan.months);
  // Idempotencia: un solo cobro por suscripción y período. Repetir el clic devuelve el mismo cobro.
  const idempotencyKey = createHash("sha256").update(`${sub!.id}:${periodStart.toISOString().slice(0, 10)}`).digest("hex");
  const existing = await db.paymentTransaction.findUnique({ where: { idempotencyKey } });
  if (existing) {
    if (existing.status === "PAGADO") throw new ValidationError("Ese período ya está pagado.");
    if (existing.status === "PENDIENTE") return existing;
  }
  const tx = await db.paymentTransaction.create({
    data: {
      subscriptionId: sub!.id,
      amountClp: plan.priceClp,
      provider: PROVIDER,
      providerRef: `demo_${randomUUID()}`,
      idempotencyKey: existing ? `${idempotencyKey}:${randomUUID()}` : idempotencyKey,
      periodStart,
      periodEnd,
    },
  });
  await audit({
    action: "CHECKOUT_STARTED",
    actorUserId: ctx.userId,
    organizationId: input.payerOrgId,
    entityType: "payment_transaction",
    entityId: tx.id,
    metadata: { subscriberOrgId: subscriber.id, planCode: input.planCode, amountClp: plan.priceClp, provider: PROVIDER },
  });
  return tx;
}

export async function getCheckout(ctx: AccessContext, txId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(txId)) return null;
  const tx = await db.paymentTransaction.findUnique({ where: { id: txId }, include: { subscription: { include: { subscriber: true, payer: true } } } });
  if (!tx || !adminOf(ctx, tx.subscription.payerOrgId)) return null;
  return tx;
}

// ---------- Proveedor simulado ----------

type ProviderEvent = { eventId: string; type: "payment.approved" | "payment.rejected" | "payment.refunded"; providerRef: string; amountClp: number };

/** El simulador actúa como el proveedor: envía una notificación firmada al servidor. */
export async function simulateProvider(ctx: AccessContext, txId: string, type: ProviderEvent["type"]) {
  const tx = await db.paymentTransaction.findUnique({ where: { id: txId }, include: { subscription: true } });
  if (!tx) throw new AccessDenied();
  const allowed = type === "payment.refunded" ? (await db.user.findUnique({ where: { id: ctx.userId } }))?.isPlatformAdmin : adminOf(ctx, tx.subscription.payerOrgId);
  if (!allowed) throw new AccessDenied();
  const raw = JSON.stringify({ eventId: `evt_${randomUUID()}`, type, providerRef: tx.providerRef, amountClp: tx.amountClp } satisfies ProviderEvent);
  return handleProviderNotification(raw, signPayload(raw));
}

/**
 * Punto de entrada de las notificaciones del proveedor (también lo usa /api/pagos/webhook).
 * Verifica la firma, ignora duplicados, valida el monto y actualiza el cobro y la suscripción.
 */
export async function handleProviderNotification(raw: string, signature: string | null) {
  const expected = signPayload(raw);
  const validSig = !!signature && signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  let event: ProviderEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return { status: 400 as const, result: "json inválido" };
  }
  if (!validSig) {
    await db.paymentEvent.create({
      data: { provider: PROVIDER, eventId: `firma-invalida:${randomUUID()}`, type: String(event?.type ?? ""), payload: { raw: raw.slice(0, 2000) }, signatureValid: false, result: "rechazado: firma inválida" },
    });
    return { status: 401 as const, result: "firma inválida" };
  }
  try {
    return await db.$transaction(async (tx) => {
      const dup = await tx.paymentEvent.findUnique({ where: { provider_eventId: { provider: PROVIDER, eventId: event.eventId } } });
      if (dup) return { status: 200 as const, result: "duplicado (ya procesado)" };
      const result = await applyEvent(tx, event);
      await tx.paymentEvent.create({
        data: { provider: PROVIDER, eventId: event.eventId, type: event.type, payload: event as unknown as Prisma.InputJsonValue, signatureValid: true, result },
      });
      return { status: 200 as const, result };
    });
  } catch (e) {
    // Dos notificaciones iguales al mismo tiempo: la segunda choca con el índice único y se trata como duplicada.
    if (e instanceof Error && /Unique constraint|P2002/.test(e.message)) return { status: 200 as const, result: "duplicado (ya procesado)" };
    throw e;
  }
}

async function applyEvent(tx: Prisma.TransactionClient, event: ProviderEvent) {
  const payment = await tx.paymentTransaction.findUnique({ where: { providerRef: event.providerRef }, include: { subscription: true } });
  if (!payment) return "ignorado: cobro desconocido";
  if (payment.amountClp !== event.amountClp) return "ignorado: el monto no coincide (revisar conciliación)";
  const sub = payment.subscription;
  const log = (action: string, metadata: Prisma.InputJsonValue) =>
    tx.auditLog.create({ data: { action, organizationId: sub.payerOrgId, entityType: "payment_transaction", entityId: payment.id, metadata } });

  if (event.type === "payment.approved") {
    if (payment.status !== "PENDIENTE") return `sin cambios: el cobro ya estaba ${payment.status}`;
    await tx.paymentTransaction.update({ where: { id: payment.id }, data: { status: "PAGADO", confirmedAt: new Date() } });
    await tx.subscription.update({
      where: { id: sub.id },
      data: {
        status: "ACTIVA",
        currentPeriodStart: sub.status === "ACTIVA" && sub.currentPeriodStart ? sub.currentPeriodStart : payment.periodStart,
        currentPeriodEnd: payment.periodEnd,
        cancelAtPeriodEnd: false,
      },
    });
    await log("PAYMENT_CONFIRMED", { amountClp: payment.amountClp, before: sub.status, after: "ACTIVA" });
    return "pagado";
  }
  if (event.type === "payment.rejected") {
    if (payment.status !== "PENDIENTE") return `sin cambios: el cobro ya estaba ${payment.status}`;
    await tx.paymentTransaction.update({ where: { id: payment.id }, data: { status: "RECHAZADO" } });
    if (sub.status !== "ACTIVA") await tx.subscription.update({ where: { id: sub.id }, data: { status: "PAGO_FALLIDO" } });
    await log("PAYMENT_REJECTED", { amountClp: payment.amountClp });
    return "rechazado";
  }
  if (event.type === "payment.refunded") {
    if (payment.status !== "PAGADO") return `sin cambios: el cobro estaba ${payment.status}`;
    await tx.paymentTransaction.update({ where: { id: payment.id }, data: { status: "REEMBOLSADO" } });
    await tx.subscription.update({ where: { id: sub.id }, data: { status: "CANCELADA" } });
    await log("PAYMENT_REFUNDED", { amountClp: payment.amountClp, before: sub.status, after: "CANCELADA" });
    return "reembolsado";
  }
  return "ignorado: tipo desconocido";
}

// ---------- Cancelar ----------

export async function cancelSubscription(ctx: AccessContext, subscriptionId: string) {
  const sub = await db.subscription.findUnique({ where: { id: subscriptionId } });
  if (!sub || !(adminOf(ctx, sub.payerOrgId) || adminOf(ctx, sub.subscriberOrgId))) throw new AccessDenied();
  if (sub.status === "CANCELADA") return;
  const immediate = sub.status !== "ACTIVA";
  await db.subscription.update({ where: { id: sub.id }, data: immediate ? { status: "CANCELADA" } : { cancelAtPeriodEnd: true } });
  await audit({
    action: "SUBSCRIPTION_CANCELED",
    actorUserId: ctx.userId,
    organizationId: sub.payerOrgId,
    entityType: "subscription",
    entityId: sub.id,
    metadata: { immediate, before: sub.status },
  });
}
