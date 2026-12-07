import "server-only";
import { db } from "./db";
import { AccessDenied, isUuid, type AccessContext } from "./access";
import { ValidationError } from "./workers";
import { audit } from "./audit";
import { notifyOrganization } from "./notifications";
import { safeNotify } from "./review";
import { normalizeRut } from "@/lib/rut";

/**
 * Invitaciones de vínculo: la mandante invita a una contratista ya registrada (por RUT)
 * y el vínculo solo nace cuando la contratista acepta. Antes de aceptar, ninguna ve datos de la otra.
 */

function adminOf(ctx: AccessContext, kind: "MANDANTE" | "CONTRATISTA") {
  return ctx.memberships.filter((m) => m.kind === kind && m.role === "ORG_ADMIN").map((m) => m.organizationId);
}

export async function inviteContratista(ctx: AccessContext, input: { mandanteId: string; rut: string; message?: string }) {
  if (!adminOf(ctx, "MANDANTE").includes(input.mandanteId)) throw new AccessDenied();
  const rut = normalizeRut(input.rut);
  if (!rut) throw new ValidationError("El RUT no es válido. Revisa el número y el dígito verificador.");
  const message = input.message?.trim() || null;
  if (message && message.length > 500) throw new ValidationError("El mensaje puede tener hasta 500 caracteres.");
  const c = await db.organization.findUnique({ where: { rut }, select: { id: true, kind: true } });
  if (!c || c.kind !== "CONTRATISTA")
    throw new ValidationError("No hay una empresa contratista registrada con ese RUT. Pide a la administración de la plataforma que la registre.");
  if (await db.contractorRelationship.findUnique({ where: { mandanteId_contratistaId: { mandanteId: input.mandanteId, contratistaId: c.id } } }))
    throw new ValidationError("Ya tienes un vínculo con esa empresa.");
  if (await db.relationshipInvitation.findFirst({ where: { mandanteId: input.mandanteId, contratistaId: c.id, status: "PENDIENTE" } }))
    throw new ValidationError("Ya enviaste una invitación a esa empresa y está esperando respuesta.");
  const inv = await db.relationshipInvitation.create({ data: { mandanteId: input.mandanteId, contratistaId: c.id, invitedById: ctx.userId, message } });
  await audit({ action: "RELATIONSHIP_INVITED", actorUserId: ctx.userId, organizationId: input.mandanteId, entityType: "relationship_invitation", entityId: inv.id, metadata: { contratistaId: c.id } });
  const mandante = ctx.memberships.find((m) => m.organizationId === input.mandanteId)!.legalName;
  await safeNotify(() =>
    notifyOrganization({ organizationId: c.id, roles: ["ORG_ADMIN"], kind: "VINCULO", title: `${mandante} invita a tu empresa a trabajar con ella`, body: message, href: "/mi-empresa" }),
  );
  return inv;
}

export async function listInvitations(ctx: AccessContext) {
  const select = {
    id: true,
    message: true,
    createdAt: true,
    mandante: { select: { id: true, legalName: true, rut: true } },
    contratista: { select: { id: true, legalName: true, rut: true } },
  } as const;
  const [received, sent] = await Promise.all([
    db.relationshipInvitation.findMany({ where: { contratistaId: { in: adminOf(ctx, "CONTRATISTA") }, status: "PENDIENTE" }, select, orderBy: { createdAt: "asc" } }),
    db.relationshipInvitation.findMany({ where: { mandanteId: { in: adminOf(ctx, "MANDANTE") }, status: "PENDIENTE" }, select, orderBy: { createdAt: "asc" } }),
  ]);
  return { received, sent };
}

/** La contratista acepta o rechaza; la mandante puede cancelar la suya. */
export async function answerInvitation(ctx: AccessContext, invitationId: string, answer: "ACEPTADA" | "RECHAZADA" | "CANCELADA") {
  if (!isUuid(invitationId)) throw new AccessDenied();
  const inv = await db.relationshipInvitation.findUnique({ where: { id: invitationId } });
  if (!inv) throw new AccessDenied();
  const side = answer === "CANCELADA" ? inv.mandanteId : inv.contratistaId;
  if (!adminOf(ctx, answer === "CANCELADA" ? "MANDANTE" : "CONTRATISTA").includes(side)) throw new AccessDenied();
  const rel = await db.$transaction(async (tx) => {
    const done = await tx.relationshipInvitation.updateMany({
      where: { id: inv.id, status: "PENDIENTE" },
      data: { status: answer, decidedById: ctx.userId, decidedAt: new Date() },
    });
    if (done.count !== 1) throw new ValidationError("Esta invitación ya fue respondida.");
    if (answer !== "ACEPTADA") return null;
    const exists = await tx.contractorRelationship.findUnique({ where: { mandanteId_contratistaId: { mandanteId: inv.mandanteId, contratistaId: inv.contratistaId } } });
    if (exists) throw new ValidationError("Ya existe un vínculo entre ambas empresas.");
    return tx.contractorRelationship.create({ data: { mandanteId: inv.mandanteId, contratistaId: inv.contratistaId } });
  });
  await audit({
    action: `RELATIONSHIP_INVITATION_${answer}`,
    actorUserId: ctx.userId,
    organizationId: side,
    entityType: "relationship_invitation",
    entityId: inv.id,
    metadata: { mandanteId: inv.mandanteId, contratistaId: inv.contratistaId, relationshipId: rel?.id ?? null },
  });
  if (answer !== "CANCELADA") {
    const name = ctx.memberships.find((m) => m.organizationId === inv.contratistaId)!.legalName;
    await safeNotify(() =>
      notifyOrganization({
        organizationId: inv.mandanteId,
        roles: ["ORG_ADMIN"],
        kind: "VINCULO",
        title: answer === "ACEPTADA" ? `${name} aceptó tu invitación` : `${name} rechazó tu invitación`,
        href: "/mi-empresa",
      }),
    );
  }
  return rel;
}
