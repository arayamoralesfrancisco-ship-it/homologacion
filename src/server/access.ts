import "server-only";
import { db } from "./db";
import { audit } from "./audit";
import type { MemberRole, OrganizationKind, Prisma } from "@/generated/prisma/client";

/**
 * Capa de acceso a datos (DAL).
 *
 * TODA lectura o escritura de datos de negocio pasa por aquí y se filtra según las
 * organizaciones a las que pertenece la persona. Las páginas nunca consultan la base
 * directamente. Esconder botones en pantalla no es una medida de seguridad.
 *
 * Reglas (entrega 1):
 * - Una persona ve sus propias organizaciones.
 * - Una mandante ve sus contratos, sus faenas y el perfil básico de sus contratistas vinculadas.
 * - Una contratista ve sus contratos, las faenas de esos contratos y el perfil básico de sus mandantes.
 * - Una mandante NO ve los contratos de su contratista con otra mandante.
 * - Una contratista NO ve nada de otra contratista.
 * - Un registro ajeno se trata como inexistente (no se confirma que exista).
 */

export class AccessDenied extends Error {
  constructor(message = "No tienes permiso para esta acción") {
    super(message);
    this.name = "AccessDenied";
  }
}

export type AccessContext = {
  userId: string;
  memberships: { organizationId: string; kind: OrganizationKind; role: MemberRole; legalName: string; isSubcontractor: boolean }[];
};

export async function getAccessContext(userId: string): Promise<AccessContext> {
  const memberships = await db.membership.findMany({
    where: { userId, user: { active: true } },
    include: { organization: { select: { kind: true, legalName: true, isSubcontractor: true } } },
    orderBy: { createdAt: "asc" },
  });
  return {
    userId,
    memberships: memberships.map((m) => ({
      organizationId: m.organizationId,
      kind: m.organization.kind,
      role: m.role,
      legalName: m.organization.legalName,
      isSubcontractor: m.organization.isSubcontractor,
    })),
  };
}

function orgIds(ctx: AccessContext, kind: OrganizationKind) {
  return ctx.memberships.filter((m) => m.kind === kind).map((m) => m.organizationId);
}

function contractScope(ctx: AccessContext): Prisma.ContractWhereInput {
  return {
    OR: [{ mandanteId: { in: orgIds(ctx, "MANDANTE") } }, { contratistaId: { in: orgIds(ctx, "CONTRATISTA") } }],
  };
}

// ---------- Lecturas ----------

export function listMyOrganizations(ctx: AccessContext) {
  return db.organization.findMany({
    where: { id: { in: ctx.memberships.map((m) => m.organizationId) } },
    select: { id: true, kind: true, legalName: true, rut: true, isSubcontractor: true },
    orderBy: { legalName: "asc" },
  });
}

/** Contrapartes vinculadas: solo datos básicos de perfil. */
export async function listCounterparties(ctx: AccessContext) {
  const mandanteIds = orgIds(ctx, "MANDANTE");
  const contratistaIds = orgIds(ctx, "CONTRATISTA");
  const relationships = await db.contractorRelationship.findMany({
    where: { OR: [{ mandanteId: { in: mandanteIds } }, { contratistaId: { in: contratistaIds } }] },
    select: {
      id: true,
      status: true,
      sharesCompanyBook: true,
      mandanteId: true,
      contratistaId: true,
      mandante: { select: { id: true, legalName: true, rut: true } },
      contratista: { select: { id: true, legalName: true, rut: true } },
    },
  });
  return relationships.map((r) => {
    const iAmMandante = mandanteIds.includes(r.mandanteId);
    return {
      relationshipId: r.id,
      status: r.status,
      sharesCompanyBook: r.sharesCompanyBook,
      myOrganizationId: iAmMandante ? r.mandanteId : r.contratistaId,
      role: iAmMandante ? ("CONTRATISTA" as const) : ("MANDANTE" as const),
      organization: iAmMandante ? r.contratista : r.mandante,
    };
  });
}

const contractListSelect = {
  id: true,
  code: true,
  title: true,
  status: true,
  startDate: true,
  endDate: true,
  mandante: { select: { id: true, legalName: true } },
  contratista: { select: { id: true, legalName: true } },
} satisfies Prisma.ContractSelect;

export function listContracts(ctx: AccessContext) {
  return db.contract.findMany({ where: contractScope(ctx), select: contractListSelect, orderBy: { code: "asc" } });
}

/** Devuelve null si el contrato no existe O si la persona no tiene acceso (no se distingue). */
export function getContract(ctx: AccessContext, contractId: string) {
  if (!isUuid(contractId)) return Promise.resolve(null);
  return db.contract.findFirst({
    where: { AND: [{ id: contractId }, contractScope(ctx)] },
    select: {
      ...contractListSelect,
      sites: { select: { site: { select: { id: true, name: true, region: true, commune: true } } } },
    },
  });
}

export function listSites(ctx: AccessContext) {
  return db.site.findMany({
    where: {
      OR: [
        { mandanteId: { in: orgIds(ctx, "MANDANTE") } },
        { contracts: { some: { contract: { contratistaId: { in: orgIds(ctx, "CONTRATISTA") } } } } },
      ],
    },
    select: { id: true, name: true, region: true, commune: true, mandante: { select: { id: true, legalName: true } } },
    orderBy: { name: "asc" },
  });
}

// ---------- Escrituras ----------

export type NewContractInput = {
  mandanteId: string;
  contratistaId: string;
  code: string;
  title: string;
  startDate?: Date | null;
  endDate?: Date | null;
  siteIds?: string[];
};

/** Solo un administrador de la mandante puede crear contratos, y solo con contratistas vinculadas y faenas propias. */
export async function createContract(ctx: AccessContext, input: NewContractInput) {
  const membership = ctx.memberships.find((m) => m.organizationId === input.mandanteId);
  if (!membership || membership.kind !== "MANDANTE" || membership.role !== "ORG_ADMIN") throw new AccessDenied();

  const relationship = await db.contractorRelationship.findUnique({
    where: { mandanteId_contratistaId: { mandanteId: input.mandanteId, contratistaId: input.contratistaId } },
  });
  if (!relationship || relationship.status !== "ACTIVA") throw new AccessDenied("La contratista no está vinculada");

  const siteIds = [...new Set(input.siteIds ?? [])];
  if (siteIds.length) {
    const own = await db.site.count({ where: { id: { in: siteIds }, mandanteId: input.mandanteId } });
    if (own !== siteIds.length) throw new AccessDenied("Hay faenas que no pertenecen a la mandante");
  }

  const contract = await db.contract.create({
    data: {
      relationshipId: relationship.id,
      mandanteId: input.mandanteId,
      contratistaId: input.contratistaId,
      code: input.code,
      title: input.title,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      sites: { create: siteIds.map((siteId) => ({ siteId })) },
    },
    select: { id: true },
  });
  await audit({
    action: "CONTRACT_CREATED",
    actorUserId: ctx.userId,
    organizationId: input.mandanteId,
    entityType: "contract",
    entityId: contract.id,
  });
  return contract;
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
