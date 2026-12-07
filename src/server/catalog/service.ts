import "server-only";
import { db } from "../db";
import { audit } from "../audit";
import { AccessDenied, type AccessContext, getContract } from "../access";
import { requirePlatformAdmin } from "../admin";
import { ValidationError } from "../workers";
import { evaluateRule, type Evaluation, type Facts, type Parameter, type Rule } from "./engine";
import type { RequirementLevel } from "@/generated/prisma/client";

/**
 * Catálogo y evaluación de checklists.
 * - El catálogo maestro (sin dueño) lo pueden leer todas las personas con sesión.
 * - Los requisitos propios de una mandante solo los ven esa mandante y las contratistas
 *   en los contratos o faenas a los que se limitan.
 */

const versionSelect = {
  id: true,
  version: true,
  status: true,
  originalText: true,
  explanatoryText: true,
  expectedEvidence: true,
  legalReference: true,
  originalApplicabilityText: true,
  rule: true,
  ruleExplanation: true,
  needsProfessionalReview: true,
  reviewNote: true,
  validFrom: true,
} as const;

const requirementSelect = {
  id: true,
  code: true,
  level: true,
  types: true,
  category: true,
  sourceSheet: true,
  sourceRow: true,
  ownerOrganizationId: true,
} as const;

/** Última versión APROBADA y vigente de cada requisito del catálogo maestro. */
export async function listMasterCatalog() {
  const reqs = await db.requirement.findMany({
    where: { ownerOrganizationId: null },
    select: {
      ...requirementSelect,
      versions: { where: { status: "APROBADA", validTo: null }, orderBy: { version: "desc" }, take: 1, select: versionSelect },
    },
    orderBy: { code: "asc" },
  });
  return reqs.filter((r) => r.versions.length).map(({ versions, ...r }) => ({ ...r, current: versions[0] }));
}

export async function listCatalogSources() {
  const [sources, run] = await Promise.all([
    db.requirementSource.findMany({ orderBy: { sourceRow: "asc" } }),
    db.importRun.findFirst({ orderBy: { createdAt: "desc" }, include: { notes: { orderBy: { sourceRow: "asc" } } } }),
  ]);
  return { sources, notes: run?.notes ?? [], lastImport: run ? { fileName: run.fileName, sha256: run.sha256, createdAt: run.createdAt } : null };
}

async function loadParameters() {
  const params = await db.applicabilityParameter.findMany();
  return new Map<string, Parameter>(params.map((p) => [p.key, { key: p.key, label: p.label, value: p.value, confirmed: p.confirmed }]));
}

export type ChecklistScope = { contractId?: string; siteId?: string };

export type EvaluatedItem = {
  position: number;
  requirementId: string;
  requirementVersionId: string;
  code: string;
  level: RequirementLevel;
  originalText: string;
  expectedEvidence: string | null;
  legalReference: string | null;
  origin: "CATALOGO" | "MANDANTE";
  needsProfessionalReview: boolean;
} & Evaluation;

export type EvaluatedChecklist = {
  templateCode: string;
  templateVersionId: string;
  templateVersion: number;
  evaluatedAt: Date;
  items: EvaluatedItem[];
  totals: Record<Evaluation["outcome"], number>;
};

const TEMPLATE_LEVELS: Record<string, RequirementLevel[]> = {
  CHECKLIST_INGRESO: ["TRABAJADOR", "ASIGNACION"],
  LIBRO_DOCUMENTOS_LEGALES: ["EMPRESA"],
};

/**
 * Evalúa una plantilla con los datos conocidos. Si se indica un contrato (y opcionalmente
 * una faena), agrega los requisitos propios de esa mandante limitados a ese ámbito.
 * Devuelve la versión de plantilla usada para mantener la trazabilidad.
 */
export async function evaluateChecklist(
  ctx: AccessContext,
  templateCode: string,
  facts: Facts,
  scope: ChecklistScope = {},
): Promise<EvaluatedChecklist> {
  let mandanteId: string | null = null;
  if (scope.contractId) {
    const contract = await getContract(ctx, scope.contractId);
    if (!contract) throw new AccessDenied("Contrato no encontrado");
    if (scope.siteId && !contract.sites.some((s) => s.site.id === scope.siteId)) {
      throw new AccessDenied("La faena no pertenece al contrato");
    }
    mandanteId = contract.mandante.id;
  } else if (scope.siteId) {
    throw new AccessDenied("Indica el contrato de la faena");
  }

  const template = await db.checklistTemplate.findUnique({
    where: { code: templateCode },
    select: {
      code: true,
      versions: {
        where: { status: "APROBADA" },
        orderBy: { version: "desc" },
        take: 1,
        select: {
          id: true,
          version: true,
          items: {
            orderBy: { position: "asc" },
            select: { position: true, requirementVersion: { select: { ...versionSelect, requirement: { select: requirementSelect } } } },
          },
        },
      },
    },
  });
  const tv = template?.versions[0];
  if (!tv) throw new Error(`No hay una versión aprobada de la plantilla ${templateCode}`);

  const parameters = await loadParameters();
  const master = await listMasterCatalog();
  const masterByCode = new Map(master.map((r) => [r.code, r]));

  const cache = new Map<string, Evaluation>();
  const evaluating = new Set<string>();
  const env = { facts, parameters, evaluateCode: (code: string) => evalCode(code) };
  function evalCode(code: string): Evaluation | undefined {
    if (cache.has(code)) return cache.get(code);
    const req = masterByCode.get(code);
    if (!req || evaluating.has(code)) return undefined; // inexistente o dependencia circular → REVISION
    evaluating.add(code);
    const result = evaluateRule(req.current.rule as Rule, env);
    evaluating.delete(code);
    cache.set(code, result);
    return result;
  }

  const items: EvaluatedItem[] = tv.items.map(({ position, requirementVersion: v }) => {
    const result = evaluateRule(v.rule as Rule, env);
    return {
      position,
      requirementId: v.requirement.id,
      requirementVersionId: v.id,
      code: v.requirement.code,
      level: v.requirement.level,
      originalText: v.originalText,
      expectedEvidence: v.expectedEvidence,
      legalReference: v.legalReference,
      origin: "CATALOGO" as const,
      needsProfessionalReview: v.needsProfessionalReview,
      ...result,
    };
  });

  if (mandanteId) {
    const extras = await db.requirement.findMany({
      where: {
        ownerOrganizationId: mandanteId,
        level: { in: TEMPLATE_LEVELS[templateCode] ?? [] },
        AND: [
          { OR: [{ scopeContractId: null }, { scopeContractId: scope.contractId }] },
          { OR: [{ scopeSiteId: null }, ...(scope.siteId ? [{ scopeSiteId: scope.siteId }] : [])] },
        ],
      },
      select: {
        ...requirementSelect,
        versions: { where: { status: "APROBADA", validTo: null }, orderBy: { version: "desc" }, take: 1, select: versionSelect },
      },
      orderBy: { code: "asc" },
    });
    for (const r of extras) {
      const v = r.versions[0];
      if (!v) continue;
      items.push({
        position: items.length + 1,
        requirementId: r.id,
        requirementVersionId: v.id,
        code: r.code,
        level: r.level,
        originalText: v.originalText,
        expectedEvidence: v.expectedEvidence,
        legalReference: v.legalReference,
        origin: "MANDANTE",
        needsProfessionalReview: v.needsProfessionalReview,
        ...evaluateRule(v.rule as Rule, env),
      });
    }
  }

  const totals = { APLICA: 0, NO_APLICA: 0, REVISION: 0 };
  for (const i of items) totals[i.outcome]++;
  return { templateCode, templateVersionId: tv.id, templateVersion: tv.version, evaluatedAt: new Date(), items, totals };
}

export type NewMandanteRequirement = {
  mandanteId: string;
  code: string;
  level: "EMPRESA" | "TRABAJADOR" | "ASIGNACION";
  text: string;
  expectedEvidence?: string;
  reference?: string;
  contractId?: string;
  siteId?: string;
};

/** Un administrador o evaluador de la mandante agrega un requisito propio (no toca el catálogo maestro). */
export async function createMandanteRequirement(ctx: AccessContext, input: NewMandanteRequirement) {
  editableMandante(ctx, input.mandanteId);
  if (/^(CI|DL)-/i.test(input.code)) throw new AccessDenied("Los códigos CI- y DL- están reservados al catálogo maestro");

  const req = await db.requirement.create({
    data: {
      code: input.code,
      level: input.level,
      types: ["CONTRACTUAL"],
      category: "Requisito de la mandante",
      ownerOrganizationId: input.mandanteId,
      scopeContractId: input.contractId ?? null,
      scopeSiteId: input.siteId ?? null,
      versions: {
        create: {
          version: 1,
          status: "APROBADA",
          originalText: input.text,
          expectedEvidence: input.expectedEvidence ?? null,
          legalReference: input.reference ?? null,
          rule: { tipo: "siempre" },
          ruleExplanation: "Exigencia propia de la mandante en su ámbito.",
          createdByUserId: ctx.userId,
        },
      },
    },
    select: { id: true },
  });
  await audit({ action: "MANDANTE_REQUIREMENT_CREATED", actorUserId: ctx.userId, organizationId: input.mandanteId, entityType: "requirement", entityId: req.id });
  return req;
}

function editableMandante(ctx: AccessContext, mandanteId: string) {
  const m = ctx.memberships.find((x) => x.organizationId === mandanteId);
  if (!m || m.kind !== "MANDANTE" || !["ORG_ADMIN", "EVALUADOR"].includes(m.role)) throw new AccessDenied();
}

/** Requisitos propios vigentes de las mandantes donde la persona puede editarlos, con sus contratos y faenas para el formulario. */
export async function listMandanteRequirements(ctx: AccessContext) {
  const ids = ctx.memberships.filter((m) => m.kind === "MANDANTE" && ["ORG_ADMIN", "EVALUADOR"].includes(m.role)).map((m) => m.organizationId);
  if (!ids.length) return [];
  const [reqs, contracts, sites] = await Promise.all([
    db.requirement.findMany({
      where: { ownerOrganizationId: { in: ids }, versions: { some: { status: "APROBADA", validTo: null } } },
      select: {
        ...requirementSelect,
        contract: { select: { code: true, title: true } },
        site: { select: { name: true } },
        versions: { where: { status: "APROBADA", validTo: null }, orderBy: { version: "desc" }, take: 1, select: versionSelect },
      },
      orderBy: { code: "asc" },
    }),
    db.contract.findMany({ where: { mandanteId: { in: ids } }, select: { id: true, mandanteId: true, code: true, title: true }, orderBy: { code: "asc" } }),
    db.site.findMany({ where: { mandanteId: { in: ids } }, select: { id: true, mandanteId: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return ctx.memberships
    .filter((m) => ids.includes(m.organizationId))
    .map((m) => ({
      mandanteId: m.organizationId,
      legalName: m.legalName,
      contracts: contracts.filter((c) => c.mandanteId === m.organizationId),
      sites: sites.filter((s) => s.mandanteId === m.organizationId),
      requirements: reqs.filter((r) => r.ownerOrganizationId === m.organizationId).map(({ versions, ...r }) => ({ ...r, current: versions[0] })),
    }));
}

/** Retira un requisito propio: deja de pedirse en checklists nuevos o recalculados. La versión queda guardada como historial. */
export async function retireMandanteRequirement(ctx: AccessContext, requirementId: string) {
  const req = await db.requirement.findUnique({ where: { id: requirementId }, select: { ownerOrganizationId: true } });
  if (!req?.ownerOrganizationId) throw new AccessDenied();
  editableMandante(ctx, req.ownerOrganizationId);
  const { count } = await db.requirementVersion.updateMany({
    where: { requirementId, status: "APROBADA", validTo: null },
    data: { status: "RETIRADA", validTo: new Date() },
  });
  if (count) {
    await audit({ action: "MANDANTE_REQUIREMENT_RETIRED", actorUserId: ctx.userId, organizationId: req.ownerOrganizationId, entityType: "requirement", entityId: requirementId });
  }
  return count > 0;
}

// ---------- Cambios normativos: borradores del catálogo maestro ----------

/** Importaciones con versiones en borrador, con el texto anterior y el nuevo de cada requisito (solo administración de la plataforma). */
export async function listCatalogDrafts(ctx: AccessContext) {
  await requirePlatformAdmin(ctx);
  const runs = await db.importRun.findMany({
    where: { OR: [{ versions: { some: { status: "BORRADOR" } } }, { templateVersions: { some: { status: "BORRADOR" } } }] },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      fileName: true,
      sha256: true,
      createdAt: true,
      versions: {
        where: { status: "BORRADOR" },
        orderBy: { requirement: { code: "asc" } },
        select: { id: true, version: true, originalText: true, expectedEvidence: true, legalReference: true, requirementId: true, requirement: { select: { code: true } } },
      },
    },
  });
  const prevs = await db.requirementVersion.findMany({
    where: { requirementId: { in: runs.flatMap((r) => r.versions.map((v) => v.requirementId)) }, status: "APROBADA", validTo: null },
    select: { requirementId: true, originalText: true, expectedEvidence: true, legalReference: true },
  });
  const prevBy = new Map(prevs.map((p) => [p.requirementId, p]));
  return runs.map((r) => ({ ...r, versions: r.versions.map((v) => ({ ...v, previous: prevBy.get(v.requirementId) ?? null })) }));
}

/** Aprueba (o descarta) todos los borradores de una importación. Al aprobar, las versiones anteriores dejan de estar vigentes desde hoy; los checklists ya creados conservan la versión con que se evaluaron. */
export async function decideCatalogDraft(ctx: AccessContext, input: { importRunId: string; approve: boolean; note: string }) {
  await requirePlatformAdmin(ctx);
  const note = input.note.trim();
  if (note.length < 10) throw new ValidationError("Explica la decisión (por ejemplo, quién validó el cambio y con qué fuente).");
  const today = new Date(new Date().toISOString().slice(0, 10));
  const result = await db.$transaction(async (tx) => {
    const drafts = await tx.requirementVersion.findMany({ where: { importRunId: input.importRunId, status: "BORRADOR" }, select: { id: true, requirementId: true } });
    const templates = await tx.templateVersion.findMany({ where: { importRunId: input.importRunId, status: "BORRADOR" }, select: { id: true } });
    if (!drafts.length && !templates.length) throw new ValidationError("Esta importación no tiene cambios pendientes.");
    if (input.approve) {
      await tx.requirementVersion.updateMany({
        where: { requirementId: { in: drafts.map((d) => d.requirementId) }, status: "APROBADA", validTo: null },
        data: { validTo: today },
      });
      await tx.requirementVersion.updateMany({ where: { id: { in: drafts.map((d) => d.id) } }, data: { status: "APROBADA", validFrom: today } });
      await tx.templateVersion.updateMany({ where: { id: { in: templates.map((t) => t.id) } }, data: { status: "APROBADA" } });
    } else {
      await tx.requirementVersion.updateMany({ where: { id: { in: drafts.map((d) => d.id) } }, data: { status: "RETIRADA" } });
      await tx.templateVersion.updateMany({ where: { id: { in: templates.map((t) => t.id) } }, data: { status: "RETIRADA" } });
    }
    await tx.auditLog.create({
      data: {
        action: input.approve ? "CATALOG_DRAFT_APPROVED" : "CATALOG_DRAFT_REJECTED",
        actorUserId: ctx.userId,
        entityType: "import_run",
        entityId: input.importRunId,
        metadata: { note, requirementVersions: drafts.length, templateVersions: templates.length },
      },
    });
    return { requirementVersions: drafts.length, templateVersions: templates.length };
  });
  return result;
}
