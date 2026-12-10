import "server-only";
import { db } from "./db";
import { AccessDenied, type AccessContext } from "./access";
import type { MemberRole } from "@/generated/prisma/client";
import { sendPush } from "./push";

/**
 * Avisos dentro de la aplicación. Cada persona puede desactivar cada tipo de aviso.
 * Un aviso con dedupKey no se repite para la misma persona.
 */

export const NOTIFICATION_KINDS = {
  SOLICITUD: "Tus solicitudes y documentos de Homologa Prevención",
  EQUIPO: "Trabajo del equipo: propuestas de documentos, clientes nuevos y respuestas",
  CUENTA: "Personas que olvidaron su contraseña",
} as const;

export type NotificationKind = keyof typeof NOTIFICATION_KINDS;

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
 * Avisa a personas concretas: en la campanita y, si activaron las notificaciones emergentes, en su dispositivo.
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
  return res.count;
}

/** Avisa a los profesionales del equipo (todos, o solo los de un rol). */
export async function notifyTeam(n: Omit<NewNotification, "roles">, role?: "PREVENCIONISTA" | "ABOGADO") {
  const team = await db.user.findMany({
    where: { active: true, professionalRole: role ? role : { not: null } },
    select: { id: true },
  });
  return notifyUsers(team.map((u) => u.id), n);
}

// Los avisos de funciones que ya no existen (documentos subidos por clientes, vínculos, vencimientos) no se muestran.
const CURRENT = { kind: { in: Object.keys(NOTIFICATION_KINDS) } };

export function listNotifications(ctx: AccessContext, limit = 50) {
  return db.notification.findMany({ where: { userId: ctx.userId, ...CURRENT }, orderBy: { createdAt: "desc" }, take: limit });
}

export function unreadCount(userId: string) {
  return db.notification.count({ where: { userId, readAt: null, ...CURRENT } });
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
