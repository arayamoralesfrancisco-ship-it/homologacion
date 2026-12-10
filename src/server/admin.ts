import "server-only";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext } from "./access";
import { ValidationError } from "./workers";
import { newToken, sha256 } from "./crypto";
import { hashPassword, passwordProblem, verifyPassword } from "./auth/password";
import { normalizeEmail } from "./auth/login";
import { normalizeRut } from "@/lib/rut";
import { appUrl, sendMail } from "./mail";
import type { MemberRole, OrganizationKind, RelationshipStatus } from "@/generated/prisma/client";

/**
 * Administración de cuentas y organizaciones.
 * - El administrador de una organización gestiona sus miembros e invitaciones.
 * - El administrador de la plataforma crea organizaciones y vínculos mandante–contratista.
 * - Los enlaces (invitación, restablecimiento) se muestran UNA vez al administrador para que los entregue;
 *   en la base solo queda su huella. "¿Olvidaste tu contraseña?" envía el enlace por correo (ver mail.ts).
 */

export const INVITATION_TTL_MS = 7 * 24 * 3600 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;
const ROLES: MemberRole[] = ["ORG_ADMIN", "EVALUADOR", "ENCARGADO_DOCUMENTAL", "LECTOR"];
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

async function isPlatformAdmin(ctx: AccessContext) {
  const u = await db.user.findUnique({ where: { id: ctx.userId }, select: { isPlatformAdmin: true, active: true } });
  return !!u?.active && u.isPlatformAdmin;
}

export async function requirePlatformAdmin(ctx: AccessContext) {
  if (!(await isPlatformAdmin(ctx))) throw new AccessDenied();
}

/** ¿Administra esta persona la organización? (administrador de la organización o de la plataforma) */
async function canAdminOrg(ctx: AccessContext, organizationId: string) {
  if (ctx.memberships.some((m) => m.organizationId === organizationId && m.role === "ORG_ADMIN")) return true;
  return isPlatformAdmin(ctx);
}

/** Roles que tienen sentido según el tipo de organización. */
export function rolesFor(kind: OrganizationKind): MemberRole[] {
  return kind === "MANDANTE" ? ["ORG_ADMIN", "EVALUADOR", "LECTOR"] : ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL", "LECTOR"];
}

// ---------- Miembros e invitaciones ----------

export async function listOrgAdminView(ctx: AccessContext, organizationId: string) {
  if (!isUuid(organizationId) || !(await canAdminOrg(ctx, organizationId))) return null;
  const org = await db.organization.findUnique({ where: { id: organizationId } });
  if (!org) return null;
  const [members, invitations] = await Promise.all([
    db.membership.findMany({
      where: { organizationId },
      include: { user: { select: { id: true, name: true, email: true, active: true, lastLoginAt: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.invitation.findMany({ where: { organizationId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
  ]);
  return { org, members, invitations, roles: rolesFor(org.kind) };
}

export async function inviteMember(ctx: AccessContext, input: { organizationId: string; email: string; name: string; role: MemberRole }) {
  if (!isUuid(input.organizationId) || !(await canAdminOrg(ctx, input.organizationId))) throw new AccessDenied();
  const org = await db.organization.findUniqueOrThrow({ where: { id: input.organizationId } });
  if (!rolesFor(org.kind).includes(input.role)) throw new ValidationError("Ese rol no corresponde a este tipo de empresa.");
  const email = normalizeEmail(input.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) throw new ValidationError("Revisa el correo.");
  const name = input.name.trim();
  if (name.length < 2) throw new ValidationError("Escribe el nombre.");
  const existing = await db.membership.findFirst({ where: { organizationId: org.id, user: { email } } });
  if (existing) throw new ValidationError("Esa persona ya es parte de la empresa.");
  // Una invitación vigente a la vez por correo y empresa.
  await db.invitation.updateMany({ where: { organizationId: org.id, email, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
  const token = newToken();
  const inv = await db.invitation.create({
    data: { tokenHash: sha256(token), email, name, organizationId: org.id, role: input.role, invitedById: ctx.userId, expiresAt: new Date(Date.now() + INVITATION_TTL_MS) },
  });
  await audit({ action: "INVITATION_CREATED", actorUserId: ctx.userId, organizationId: org.id, entityType: "invitation", entityId: inv.id, metadata: { email, role: input.role } });
  return { token, invitation: inv };
}

export async function revokeInvitation(ctx: AccessContext, invitationId: string) {
  if (!isUuid(invitationId)) throw new AccessDenied();
  const inv = await db.invitation.findUnique({ where: { id: invitationId } });
  if (!inv || !(await canAdminOrg(ctx, inv.organizationId))) throw new AccessDenied();
  await db.invitation.update({ where: { id: inv.id }, data: { revokedAt: new Date() } });
  await audit({ action: "INVITATION_REVOKED", actorUserId: ctx.userId, organizationId: inv.organizationId, entityType: "invitation", entityId: inv.id });
}

async function findInvitation(token: string) {
  const inv = await db.invitation.findUnique({ where: { tokenHash: sha256(token) }, include: { organization: true } });
  if (!inv || inv.acceptedAt || inv.revokedAt || inv.expiresAt <= new Date()) return null;
  return inv;
}

/** Para mostrar la invitación antes de aceptarla. */
export async function getInvitation(token: string) {
  const inv = await findInvitation(token);
  if (!inv) return null;
  const hasAccount = !!(await db.user.findUnique({ where: { email: inv.email }, select: { id: true } }));
  return { email: inv.email, name: inv.name, organization: inv.organization.legalName, role: inv.role, hasAccount };
}

/**
 * Aceptar: si el correo no tiene cuenta, se crea con la contraseña elegida.
 * Si ya tiene cuenta, debe confirmar su contraseña actual (nadie se apropia de una cuenta con un enlace).
 */
export async function acceptInvitation(token: string, input: { password: string; name?: string }) {
  const inv = await findInvitation(token);
  if (!inv) throw new ValidationError("La invitación no es válida o ya venció. Pide una nueva.");
  const user = await db.user.findUnique({ where: { email: inv.email } });
  let userId: string;
  if (user) {
    if (!user.active || !(await verifyPassword(input.password, user.passwordHash))) throw new ValidationError("La contraseña de tu cuenta no es correcta.");
    userId = user.id;
  } else {
    const problem = passwordProblem(input.password, inv.email);
    if (problem) throw new ValidationError(problem);
    const created = await db.user.create({
      data: { email: inv.email, name: input.name?.trim() || inv.name, passwordHash: await hashPassword(input.password), passwordChangedAt: new Date() },
    });
    userId = created.id;
  }
  const accepted = await db.invitation.updateMany({ where: { id: inv.id, acceptedAt: null, revokedAt: null }, data: { acceptedAt: new Date() } });
  if (accepted.count !== 1) throw new ValidationError("La invitación ya fue usada.");
  await db.membership.upsert({
    where: { userId_organizationId: { userId, organizationId: inv.organizationId } },
    create: { userId, organizationId: inv.organizationId, role: inv.role },
    update: {},
  });
  await audit({ action: "INVITATION_ACCEPTED", actorUserId: userId, organizationId: inv.organizationId, entityType: "invitation", entityId: inv.id, metadata: { role: inv.role, newAccount: !user } });
  return { userId };
}

async function loadMembership(ctx: AccessContext, membershipId: string) {
  if (!isUuid(membershipId)) throw new AccessDenied();
  const m = await db.membership.findUnique({ where: { id: membershipId }, include: { organization: true } });
  if (!m || !(await canAdminOrg(ctx, m.organizationId))) throw new AccessDenied();
  return m;
}

async function assertNotLastAdmin(organizationId: string, membershipId: string) {
  const admins = await db.membership.count({ where: { organizationId, role: "ORG_ADMIN", id: { not: membershipId }, user: { active: true } } });
  if (admins === 0) throw new ValidationError("La empresa debe tener al menos un administrador.");
}

export async function changeRole(ctx: AccessContext, membershipId: string, role: MemberRole) {
  const m = await loadMembership(ctx, membershipId);
  if (!ROLES.includes(role) || !rolesFor(m.organization.kind).includes(role)) throw new ValidationError("Ese rol no corresponde a este tipo de empresa.");
  if (m.role === role) return;
  if (m.role === "ORG_ADMIN") await assertNotLastAdmin(m.organizationId, m.id);
  await db.membership.update({ where: { id: m.id }, data: { role } });
  await audit({ action: "MEMBER_ROLE_CHANGED", actorUserId: ctx.userId, organizationId: m.organizationId, entityType: "membership", entityId: m.id, metadata: { userId: m.userId, before: m.role, after: role } });
}

export async function removeMember(ctx: AccessContext, membershipId: string) {
  const m = await loadMembership(ctx, membershipId);
  if (m.userId === ctx.userId) throw new ValidationError("No puedes quitarte a ti mismo.");
  if (m.role === "ORG_ADMIN") await assertNotLastAdmin(m.organizationId, m.id);
  await db.membership.delete({ where: { id: m.id } });
  // Si ya no pertenece a ninguna empresa, se cierran sus sesiones.
  if ((await db.membership.count({ where: { userId: m.userId } })) === 0) await db.session.deleteMany({ where: { userId: m.userId } });
  await audit({ action: "MEMBER_REMOVED", actorUserId: ctx.userId, organizationId: m.organizationId, entityType: "membership", entityId: m.id, metadata: { userId: m.userId, role: m.role } });
}

/**
 * Enlace para que una persona defina una contraseña nueva (válido 1 hora, un solo uso).
 * Un administrador de empresa solo puede hacerlo si la persona pertenece únicamente a empresas que él administra;
 * si no, solo el administrador de la plataforma.
 */
export async function createPasswordReset(ctx: AccessContext, userId: string) {
  if (!isUuid(userId)) throw new AccessDenied();
  const target = await db.user.findUnique({ where: { id: userId }, include: { memberships: true } });
  if (!target) throw new AccessDenied();
  const adminOf = new Set(ctx.memberships.filter((m) => m.role === "ORG_ADMIN").map((m) => m.organizationId));
  const allowed = (target.memberships.length > 0 && target.memberships.every((m) => adminOf.has(m.organizationId))) || (await isPlatformAdmin(ctx));
  if (!allowed) throw new AccessDenied("Esta persona también pertenece a otras empresas: pide el restablecimiento al administrador de la plataforma.");
  const token = newToken();
  await db.passwordReset.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
  await db.passwordReset.create({ data: { tokenHash: sha256(token), userId, createdById: ctx.userId, expiresAt: new Date(Date.now() + RESET_TTL_MS) } });
  await audit({ action: "PASSWORD_RESET_CREATED", actorUserId: ctx.userId, entityType: "user", entityId: userId });
  return { token };
}

export const MAX_RESET_REQUESTS_PER_HOUR = 5;

/**
 * "¿Olvidaste tu contraseña?": la propia persona pide el enlace y le llega por correo.
 * Responde siempre igual (no revela qué correos existen) y limita pedidos por conexión y por cuenta.
 * Devuelve el token solo para pruebas; nunca se muestra en pantalla.
 */
export async function requestPasswordReset(rawEmail: string, ip: string | null, now = new Date()) {
  const hourAgo = new Date(now.getTime() - 3600_000);
  if (ip && (await db.auditLog.count({ where: { action: "PASSWORD_RESET_REQUESTED", ip, createdAt: { gt: hourAgo } } })) >= MAX_RESET_REQUESTS_PER_HOUR) return null;
  const user = await db.user.findUnique({ where: { email: normalizeEmail(rawEmail) }, select: { id: true, email: true, name: true, active: true } });
  await audit({ action: "PASSWORD_RESET_REQUESTED", actorUserId: user?.id ?? null, entityType: "user", entityId: user?.id, ip });
  if (!user?.active) return null;
  if ((await db.passwordReset.count({ where: { userId: user.id, createdById: user.id, createdAt: { gt: hourAgo } } })) >= 3) return null;

  const token = newToken();
  await db.passwordReset.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } });
  await db.passwordReset.create({ data: { tokenHash: sha256(token), userId: user.id, createdById: user.id, expiresAt: new Date(now.getTime() + RESET_TTL_MS) } });
  const link = `${appUrl()}/restablecer/${token}`;
  try {
    await sendMail({
      to: user.email,
      subject: "Crea tu contraseña nueva · Homologa Prevención",
      text: `Hola ${user.name}:\n\nPediste crear una contraseña nueva. Abre este enlace (dura 1 hora y sirve una sola vez):\n${link}\n\nSi no fuiste tú, ignora este correo: tu contraseña no cambia.`,
      html: resetEmailHtml(user.name, link),
    });
  } catch (e) {
    console.error("[mail] no se pudo enviar el enlace de contraseña", e);
  }
  return { token };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function resetEmailHtml(name: string, link: string) {
  return `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f2544">
<h1 style="font-size:24px">Hola ${esc(name)}</h1>
<p style="font-size:17px">Pediste crear una contraseña nueva para Homologa Prevención.</p>
<p style="text-align:center;margin:32px 0"><a href="${esc(link)}" style="background:#00b871;color:#0f2544;font-weight:bold;font-size:18px;padding:16px 28px;border-radius:14px;text-decoration:none;display:inline-block">CREAR CONTRASEÑA NUEVA</a></p>
<p style="font-size:15px;color:#475569">El enlace dura 1 hora y sirve una sola vez. Si no fuiste tú, ignora este correo: tu contraseña no cambia.</p>
</div>`;
}

export async function getPasswordReset(token: string) {
  const r = await db.passwordReset.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { select: { email: true, active: true } } } });
  if (!r || r.usedAt || r.expiresAt <= new Date() || !r.user.active) return null;
  return { email: r.user.email };
}

export async function redeemPasswordReset(token: string, password: string) {
  const r = await db.passwordReset.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!r || r.usedAt || r.expiresAt <= new Date() || !r.user.active) throw new ValidationError("El enlace no es válido o ya venció. Pide uno nuevo.");
  const problem = passwordProblem(password, r.user.email);
  if (problem) throw new ValidationError(problem);
  const used = await db.passwordReset.updateMany({ where: { id: r.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count !== 1) throw new ValidationError("El enlace ya fue usado.");
  await db.$transaction([
    db.user.update({ where: { id: r.userId }, data: { passwordHash: await hashPassword(password), passwordChangedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: r.userId } }),
  ]);
  await audit({ action: "PASSWORD_RESET_USED", actorUserId: r.userId, entityType: "user", entityId: r.userId });
}

/** Cambio de contraseña por la propia persona. Cierra sus otras sesiones. */
export async function changePassword(ctx: AccessContext, current: string, next: string, currentSessionTokenHash?: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: ctx.userId } });
  if (!(await verifyPassword(current, user.passwordHash))) throw new ValidationError("Tu contraseña actual no es correcta.");
  const problem = passwordProblem(next, user.email);
  if (problem) throw new ValidationError(problem);
  if (await verifyPassword(next, user.passwordHash)) throw new ValidationError("La nueva contraseña debe ser distinta de la actual.");
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next), passwordChangedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: user.id, ...(currentSessionTokenHash ? { tokenHash: { not: currentSessionTokenHash } } : {}) } }),
  ]);
  await audit({ action: "PASSWORD_CHANGED", actorUserId: user.id, entityType: "user", entityId: user.id });
}

// ---------- Plataforma: organizaciones y vínculos ----------

export async function listPlatform(ctx: AccessContext) {
  await requirePlatformAdmin(ctx);
  const [orgs, relationships] = await Promise.all([
    db.organization.findMany({ orderBy: { legalName: "asc" }, include: { _count: { select: { members: true } } } }),
    db.contractorRelationship.findMany({
      include: { mandante: { select: { legalName: true } }, contratista: { select: { legalName: true } } },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return { orgs, relationships };
}

export async function createOrganization(ctx: AccessContext, input: { kind: OrganizationKind; legalName: string; rut: string }) {
  await requirePlatformAdmin(ctx);
  const rut = normalizeRut(input.rut);
  if (!rut) throw new ValidationError("El RUT no es válido.");
  const legalName = input.legalName.trim();
  if (legalName.length < 3) throw new ValidationError("Escribe la razón social.");
  if (await db.organization.findUnique({ where: { rut } })) throw new ValidationError("Ya existe una empresa con ese RUT.");
  const org = await db.organization.create({ data: { kind: input.kind, legalName, rut } });
  await audit({ action: "ORGANIZATION_CREATED", actorUserId: ctx.userId, organizationId: org.id, entityType: "organization", entityId: org.id, metadata: { after: { kind: org.kind, legalName, rut } } });
  return org;
}

export async function createRelationship(ctx: AccessContext, mandanteId: string, contratistaId: string) {
  await requirePlatformAdmin(ctx);
  if (!isUuid(mandanteId) || !isUuid(contratistaId)) throw new ValidationError("Elige ambas empresas.");
  const [m, c] = await Promise.all([db.organization.findUnique({ where: { id: mandanteId } }), db.organization.findUnique({ where: { id: contratistaId } })]);
  if (m?.kind !== "MANDANTE" || c?.kind !== "CONTRATISTA") throw new ValidationError("Elige una mandante y una contratista.");
  if (await db.contractorRelationship.findUnique({ where: { mandanteId_contratistaId: { mandanteId, contratistaId } } })) throw new ValidationError("Ese vínculo ya existe.");
  const rel = await db.contractorRelationship.create({ data: { mandanteId, contratistaId } });
  await audit({ action: "RELATIONSHIP_CREATED", actorUserId: ctx.userId, organizationId: mandanteId, entityType: "contractor_relationship", entityId: rel.id, metadata: { mandanteId, contratistaId } });
  return rel;
}

export async function setRelationshipStatus(ctx: AccessContext, relationshipId: string, status: RelationshipStatus) {
  await requirePlatformAdmin(ctx);
  const rel = await db.contractorRelationship.findUnique({ where: { id: relationshipId } });
  if (!rel) throw new AccessDenied();
  await db.contractorRelationship.update({ where: { id: rel.id }, data: { status } });
  await audit({ action: "RELATIONSHIP_STATUS_CHANGED", actorUserId: ctx.userId, organizationId: rel.mandanteId, entityType: "contractor_relationship", entityId: rel.id, metadata: { before: rel.status, after: status } });
}

// ---------- Auditoría ----------

export async function listAudit(ctx: AccessContext, opts: { organizationId?: string; page?: number } = {}) {
  const platform = await isPlatformAdmin(ctx);
  const adminOrgs = ctx.memberships.filter((m) => m.role === "ORG_ADMIN").map((m) => m.organizationId);
  if (!platform && !adminOrgs.length) throw new AccessDenied();
  let orgFilter: string[] | undefined = platform ? undefined : adminOrgs;
  if (opts.organizationId) {
    if (!platform && !adminOrgs.includes(opts.organizationId)) throw new AccessDenied();
    orgFilter = [opts.organizationId];
  }
  const page = Math.max(1, opts.page ?? 1);
  const PAGE = 50;
  const where = orgFilter ? { organizationId: { in: orgFilter } } : {};
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { actor: { select: { name: true, email: true } } } }),
    db.auditLog.count({ where }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE)), platform };
}
