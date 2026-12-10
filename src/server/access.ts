import "server-only";
import { db } from "./db";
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

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
