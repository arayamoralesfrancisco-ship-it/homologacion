import "server-only";
import { db } from "./db";
import { AccessDenied, type AccessContext } from "./access";
import { startOfToday } from "@/lib/dates";
import type { MemberRole } from "@/generated/prisma/client";
import { sendPush } from "./push";
import { noticeEmail, sendMail } from "./mail";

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
  SOLICITUD: "Tus solicitudes y documentos de Homologa Prevención",
  EQUIPO: "Trabajo del equipo: propuestas de documentos, clientes nuevos y respuestas",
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
  return notifyUsers(members.map((m) => m.userId), n);
}

/**
 * Avisa a personas concretas: en la campanita, por correo y, si activaron las notificaciones emergentes, en su dispositivo.
 * organizationId es la empresa a la que se refiere el aviso.
 */
export async function notifyUsers(userIds: string[], n: Omit<NewNotification, "roles">) {
  if (!userIds.length) return 0;
  const muted = await db.notificationPreference.findMany({
    where: { userId: { in: userIds }, kind: n.kind, enabled: false },
    select: { userId: true },
  });
  const mutedIds = new Set(muted.map((m) => m.userId));
  const targets = [...new Set(userIds)].filter((id) => !mutedIds.has(id));
  // Un aviso que no se repite (dedupKey) tampoco se vuelve a enviar por correo.
  const already = n.dedupKey
    ? new Set((await db.notification.findMany({ where: { userId: { in: targets }, dedupKey: n.dedupKey }, select: { userId: true } })).map((x) => x.userId))
    : new Set<string>();
  const res = await db.notification.createMany({
    data: targets.map((userId) => ({
      userId,
      organizationId: n.organizationId,
      kind: n.kind,
      title: n.title,
      body: n.body ?? null,
      href: n.href ?? null,
      dedupKey: n.dedupKey ?? null,
    })),
    skipDuplicates: true,
  });
  await sendPush(targets, n);
  await emailUsers(targets.filter((id) => !already.has(id)), n);
  return res.count;
}

async function emailUsers(userIds: string[], n: { title: string; body?: string | null; href?: string | null }) {
  if (!userIds.length) return;
  const users = await db.user.findMany({ where: { id: { in: userIds }, active: true }, select: { email: true } });
  const mail = noticeEmail(n);
  // Un correo que falla nunca impide el aviso en la aplicación.
  const results = await Promise.allSettled(users.map((u) => sendMail({ to: u.email, ...mail })));
  for (const r of results) if (r.status === "rejected") console.error("[mail] no se pudo enviar un aviso", r.reason);
}

/** Avisa a los profesionales del equipo (todos, o solo los de un rol). */
export async function notifyTeam(n: Omit<NewNotification, "roles">, role?: "PREVENCIONISTA" | "ABOGADO") {
  const team = await db.user.findMany({
    where: { active: true, professionalRole: role ? role : { not: null } },
    select: { id: true },
  });
  return notifyUsers(team.map((u) => u.id), n);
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
