import "server-only";
import { db } from "./db";
import { AccessDenied, type AccessContext } from "./access";
import { startOfToday } from "@/lib/dates";
import type { MemberRole } from "@/generated/prisma/client";

/**
 * Avisos dentro de la aplicación. Cada persona puede desactivar cada tipo de aviso.
 * Un aviso con dedupKey no se repite para la misma persona.
 */

export const NOTIFICATION_KINDS = {
  DOCUMENTO_POR_REVISAR: "Documentos cargados que debes revisar",
  DOCUMENTO_OBSERVADO: "Documentos con observaciones o rechazados",
  DOCUMENTO_APROBADO: "Documentos aprobados",
  HABILITACION: "Decisiones de habilitación y homologación",
  DOCUMENTO_POR_VENCER: "Documentos vencidos o por vencer",
  VINCULO: "Invitaciones y vínculos entre empresas",
} as const;

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

export const EXPIRY_WINDOW_DAYS = 30;

type NewNotification = {
  organizationId: string;
  roles: MemberRole[];
  kind: NotificationKind;
  title: string;
  body?: string | null;
  href?: string | null;
  dedupKey?: string | null;
};

/** Avisa a las personas de una organización con alguno de los roles indicados (respetando sus preferencias). */
export async function notifyOrganization(n: NewNotification) {
  const members = await db.membership.findMany({
    where: { organizationId: n.organizationId, role: { in: n.roles }, user: { active: true } },
    select: { userId: true },
  });
  if (!members.length) return 0;
  const muted = await db.notificationPreference.findMany({
    where: { userId: { in: members.map((m) => m.userId) }, kind: n.kind, enabled: false },
    select: { userId: true },
  });
  const mutedIds = new Set(muted.map((m) => m.userId));
  const res = await db.notification.createMany({
    data: members
      .filter((m) => !mutedIds.has(m.userId))
      .map((m) => ({
        userId: m.userId,
        organizationId: n.organizationId,
        kind: n.kind,
        title: n.title,
        body: n.body ?? null,
        href: n.href ?? null,
        dedupKey: n.dedupKey ?? null,
      })),
    skipDuplicates: true,
  });
  return res.count;
}

export function listNotifications(ctx: AccessContext, limit = 50) {
  return db.notification.findMany({ where: { userId: ctx.userId }, orderBy: { createdAt: "desc" }, take: limit });
}

export function unreadCount(userId: string) {
  return db.notification.count({ where: { userId, readAt: null } });
}

export async function markRead(ctx: AccessContext, id: string | "ALL") {
  await db.notification.updateMany({
    where: { userId: ctx.userId, readAt: null, ...(id === "ALL" ? {} : { id }) },
    data: { readAt: new Date() },
  });
}

export async function getPreferences(ctx: AccessContext) {
  const rows = await db.notificationPreference.findMany({ where: { userId: ctx.userId } });
  const off = new Set(rows.filter((r) => !r.enabled).map((r) => r.kind));
  return (Object.keys(NOTIFICATION_KINDS) as NotificationKind[]).map((k) => ({ kind: k, label: NOTIFICATION_KINDS[k], enabled: !off.has(k) }));
}

export async function setPreference(ctx: AccessContext, kind: string, enabled: boolean) {
  if (!(kind in NOTIFICATION_KINDS)) throw new AccessDenied();
  await db.notificationPreference.upsert({
    where: { userId_kind: { userId: ctx.userId, kind } },
    create: { userId: ctx.userId, kind, enabled },
    update: { enabled },
  });
}

// ---------- Vencimientos (tarea diaria) ----------

const WRITERS: MemberRole[] = ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL"];
const REVIEWERS: MemberRole[] = ["ORG_ADMIN", "EVALUADOR"];

/**
 * Busca documentos vigentes vencidos o que vencen dentro de 30 días y avisa:
 * a la empresa dueña y, si es de un trabajador, a la mandante del contrato.
 * Se puede ejecutar varias veces al día: no repite avisos.
 */
export async function runExpiryAlerts(now = new Date()) {
  const today = startOfToday(now);
  const limit = new Date(today.getTime() + EXPIRY_WINDOW_DAYS * 86400000);
  const versions = await db.evidenceVersion.findMany({
    where: { status: "VIGENTE", expiresAt: { not: null, lte: limit } },
    include: {
      document: {
        include: {
          checklistItem: {
            include: {
              requirementVersion: { select: { originalText: true, explanatoryText: true } },
              checklist: { include: { assignment: { include: { worker: true, contract: true } } } },
            },
          },
        },
      },
    },
  });
  let sent = 0;
  for (const v of versions) {
    const expired = v.expiresAt! < today;
    const item = v.document.checklistItem;
    const cl = item.checklist;
    const name = item.requirementVersion.explanatoryText ?? item.requirementVersion.originalText;
    const who = cl.assignment ? ` · ${cl.assignment.worker.firstName} ${cl.assignment.worker.lastName}` : "";
    const when = new Intl.DateTimeFormat("es-CL", { timeZone: "UTC" }).format(v.expiresAt!);
    const title = expired ? `Documento vencido${who}` : `Documento por vencer${who}`;
    const body = `${name} — ${expired ? "venció" : "vence"} el ${when}.`;
    const href = cl.assignment ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${cl.organizationId}`;
    const dedupKey = `vence:${v.id}:${expired ? "vencido" : "pronto"}`;
    sent += await notifyOrganization({ organizationId: cl.organizationId, roles: WRITERS, kind: "DOCUMENTO_POR_VENCER", title, body, href, dedupKey });
    if (cl.assignment) {
      sent += await notifyOrganization({ organizationId: cl.assignment.contract.mandanteId, roles: REVIEWERS, kind: "DOCUMENTO_POR_VENCER", title, body, href, dedupKey });
    }
  }
  return { checked: versions.length, sent };
}

export const ROLES = { WRITERS, REVIEWERS };
