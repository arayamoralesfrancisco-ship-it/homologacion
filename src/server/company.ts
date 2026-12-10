import "server-only";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext, isUuid } from "./access";
import { evaluateChecklist } from "./catalog/service";
import type { Facts } from "./catalog/engine";
import type { Applicability, Prisma } from "@/generated/prisma/client";

/**
 * Datos de la empresa cliente y su «libro» de documentos: qué documentos le corresponden según la ley,
 * calculado con el motor de reglas a partir de sus respuestas. El cliente nunca sube documentos.
 */

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export async function getCompanyProfile(ctx: AccessContext, organizationId: string) {
  if (!ctx.memberships.some((m) => m.organizationId === organizationId)) throw new AccessDenied();
  return db.companyProfile.findUnique({ where: { organizationId } });
}

export type CompanyProfileInput = Omit<Prisma.CompanyProfileUncheckedCreateInput, "organizationId" | "updatedById" | "updatedAt">;

export async function saveCompanyProfile(ctx: AccessContext, organizationId: string, input: CompanyProfileInput) {
  const m = ctx.memberships.find((x) => x.organizationId === organizationId);
  if (!m || m.role !== "ORG_ADMIN") throw new AccessDenied();
  const before = await db.companyProfile.findUnique({ where: { organizationId } });
  await db.companyProfile.upsert({
    where: { organizationId },
    create: { ...input, organizationId, updatedById: ctx.userId },
    update: { ...input, updatedById: ctx.userId },
  });
  await audit({
    action: "COMPANY_PROFILE_UPDATED",
    actorUserId: ctx.userId,
    organizationId,
    entityType: "company_profile",
    entityId: organizationId,
    metadata: { before: before ? JSON.parse(JSON.stringify(before)) : null, after: JSON.parse(JSON.stringify(input)) },
  });
  // Lo que corresponde depende de estos datos: si ya hay libro, se recalcula.
  if (await db.checklist.findFirst({ where: { kind: "LIBRO_EMPRESA", organizationId }, select: { id: true } })) await syncBook(ctx, organizationId);
}

async function buildFacts(organizationId: string): Promise<Facts> {
  const [profile, relationships] = await Promise.all([
    db.companyProfile.findUnique({ where: { organizationId } }),
    db.contractorRelationship.count({ where: { OR: [{ mandanteId: organizationId }, { contratistaId: organizationId }], status: "ACTIVA" } }),
  ]);
  const n = <T,>(v: T | null | undefined) => (v === null ? undefined : v);
  return {
    empresa: {
      dotacion: n(profile?.dotacion),
      tieneTrabajadores: n(profile?.tieneTrabajadores),
      tieneTrabajadoresDependientes: n(profile?.tieneTrabajadoresDependientes),
      entregaEpp: n(profile?.entregaEpp),
      usaSustanciasQuimicas: n(profile?.usaSustanciasQuimicas),
      tieneExposiciones: n(profile?.tieneExposiciones),
      agentesRiesgo: profile?.agentesRiesgoDeclarados ? profile.agentesRiesgo : undefined,
      // Si existen vínculos con otras empresas, hay régimen de subcontratación. Si no, no se sabe.
      regimenSubcontratacion: relationships > 0 ? true : undefined,
      cargosRequierenLicencias: n(profile?.cargosRequierenLicencias),
      tareasConProcedimiento: n(profile?.tareasConProcedimiento),
    },
  };
}

/** Crea o actualiza el libro de la empresa con el resultado del motor. */
async function syncBook(ctx: AccessContext, organizationId: string) {
  const evaluated = await evaluateChecklist(ctx, "LIBRO_DOCUMENTOS_LEGALES", await buildFacts(organizationId), {});
  const existing = await db.checklist.findFirst({ where: { kind: "LIBRO_EMPRESA", organizationId } });
  const checklist =
    existing ??
    (await db.checklist.create({
      data: { kind: "LIBRO_EMPRESA", organizationId, templateVersionId: evaluated.templateVersionId, evaluatedAt: evaluated.evaluatedAt },
    }));
  for (const item of evaluated.items) {
    await db.checklistItem.upsert({
      where: { checklistId_requirementVersionId: { checklistId: checklist.id, requirementVersionId: item.requirementVersionId } },
      create: {
        checklistId: checklist.id,
        requirementVersionId: item.requirementVersionId,
        position: item.position,
        origin: item.origin,
        computedApplicability: item.outcome,
        computedExplanation: item.explanation,
      },
      update: { computedApplicability: item.outcome, computedExplanation: item.explanation, position: item.position },
    });
  }
  if (existing) await db.checklist.update({ where: { id: checklist.id }, data: { evaluatedAt: evaluated.evaluatedAt } });
  return checklist.id;
}

export async function ensureCompanyBook(ctx: AccessContext, organizationId: string) {
  if (!ctx.memberships.some((m) => m.organizationId === organizationId)) throw new AccessDenied();
  const existing = await db.checklist.findFirst({ where: { kind: "LIBRO_EMPRESA", organizationId }, select: { id: true } });
  return existing ? existing.id : syncBook(ctx, organizationId);
}

export function effectiveApplicability(i: { computedApplicability: Applicability; manualApplicability: Applicability | null }) {
  return i.manualApplicability ?? i.computedApplicability;
}

/** Libro de una empresa de la persona: qué documentos le corresponden. */
export async function getChecklist(ctx: AccessContext, checklistId: string) {
  if (!isUuid(checklistId)) return null;
  const c = await db.checklist.findFirst({
    where: { id: checklistId, kind: "LIBRO_EMPRESA", organizationId: { in: ctx.memberships.map((m) => m.organizationId) } },
    include: { items: { orderBy: { position: "asc" }, include: { requirementVersion: { select: { originalText: true, explanatoryText: true, expectedEvidence: true, legalReference: true, requirement: { select: { code: true } } } } } } },
  });
  if (!c) return null;
  return { ...c, items: c.items.map((i) => ({ ...i, applicability: effectiveApplicability(i) })) };
}
