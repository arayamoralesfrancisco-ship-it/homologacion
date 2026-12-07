import "server-only";
import { startOfToday } from "@/lib/dates";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext, getContract } from "./access";
import { evaluateChecklist } from "./catalog/service";
import type { Facts } from "./catalog/engine";
import { getExtractor } from "./ai/extractor";
import { normalizeRut } from "@/lib/rut";
import type { Applicability, Prisma, WorkerLink } from "@/generated/prisma/client";

/**
 * Trabajadores, asignaciones y checklists.
 * - La contratista ve a todos sus trabajadores.
 * - La mandante ve SOLO a los trabajadores asignados a sus contratos, y solo esas asignaciones.
 * - Crear o editar: administrador o encargado documental de la contratista empleadora.
 */

const WRITE_ROLES = ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL"] as const;

function ids(ctx: AccessContext, kind: "MANDANTE" | "CONTRATISTA") {
  return ctx.memberships.filter((m) => m.kind === kind).map((m) => m.organizationId);
}

function canWriteFor(ctx: AccessContext, organizationId: string) {
  const m = ctx.memberships.find((x) => x.organizationId === organizationId);
  return !!m && (WRITE_ROLES as readonly string[]).includes(m.role);
}

/** Asignaciones visibles para la persona. */
function assignmentScope(ctx: AccessContext): Prisma.WorkerAssignmentWhereInput {
  return {
    OR: [
      { worker: { employerId: { in: ids(ctx, "CONTRATISTA") } } },
      { contract: { mandanteId: { in: ids(ctx, "MANDANTE") } } },
    ],
  };
}

function workerScope(ctx: AccessContext): Prisma.WorkerWhereInput {
  return {
    OR: [
      { employerId: { in: ids(ctx, "CONTRATISTA") } },
      { assignments: { some: { contract: { mandanteId: { in: ids(ctx, "MANDANTE") } } } } },
    ],
  };
}

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// ---------- Lecturas ----------

export function listWorkers(ctx: AccessContext) {
  return db.worker.findMany({
    where: workerScope(ctx),
    select: {
      id: true,
      rut: true,
      firstName: true,
      lastName: true,
      position: true,
      active: true,
      employer: { select: { id: true, legalName: true } },
      assignments: {
        where: assignmentScope(ctx),
        select: { id: true, status: true, contract: { select: { code: true, title: true } }, site: { select: { name: true } } },
      },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

export async function getWorker(ctx: AccessContext, workerId: string) {
  if (!isUuid(workerId)) return null;
  const worker = await db.worker.findFirst({
    where: { AND: [{ id: workerId }, workerScope(ctx)] },
    select: {
      id: true,
      rut: true,
      firstName: true,
      lastName: true,
      position: true,
      link: true,
      active: true,
      employerId: true,
      employer: { select: { id: true, legalName: true } },
      assignments: {
        where: assignmentScope(ctx),
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          startDate: true,
          endDate: true,
          taskDescription: true,
          contract: { select: { id: true, code: true, title: true, mandante: { select: { legalName: true } } } },
          site: { select: { name: true } },
        },
      },
    },
  });
  if (!worker) return null;
  return {
    ...worker,
    canEdit: canWriteFor(ctx, worker.employerId),
    isEmployerAdmin: ctx.memberships.some((m) => m.organizationId === worker.employerId && m.role === "ORG_ADMIN"),
  };
}

export async function getAssignment(ctx: AccessContext, assignmentId: string) {
  if (!isUuid(assignmentId)) return null;
  const a = await db.workerAssignment.findFirst({
    where: { AND: [{ id: assignmentId }, assignmentScope(ctx)] },
    include: {
      worker: { select: { id: true, rut: true, firstName: true, lastName: true, position: true, link: true, employerId: true } },
      contract: { select: { id: true, code: true, title: true, mandanteId: true, mandante: { select: { legalName: true } } } },
      site: { select: { id: true, name: true } },
      checklists: { select: { id: true } },
    },
  });
  if (!a) return null;
  return {
    ...a,
    canEdit: canWriteFor(ctx, a.worker.employerId),
    canDecide: canDecideOnAssignment(ctx, a.worker.employerId, a.contract.mandanteId),
    checklistId: a.checklists[0]?.id ?? null,
  };
}

function canDecideOnAssignment(ctx: AccessContext, employerId: string, mandanteId: string) {
  if (canWriteFor(ctx, employerId)) return true;
  const m = ctx.memberships.find((x) => x.organizationId === mandanteId);
  return !!m && (m.role === "ORG_ADMIN" || m.role === "EVALUADOR");
}

// ---------- Perfil de empresa ----------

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
  // Los checklists dependen de estos datos: se recalculan.
  await refreshOrganizationChecklists(ctx, organizationId);
}

// ---------- Datos para el motor de reglas ----------

async function buildFacts(organizationId: string, assignmentId?: string): Promise<Facts> {
  const [profile, relationships] = await Promise.all([
    db.companyProfile.findUnique({ where: { organizationId } }),
    db.contractorRelationship.count({ where: { OR: [{ mandanteId: organizationId }, { contratistaId: organizationId }], status: "ACTIVA" } }),
  ]);
  const n = <T,>(v: T | null | undefined) => (v === null ? undefined : v);
  const facts: Facts = {
    empresa: {
      dotacion: n(profile?.dotacion),
      tieneTrabajadores: n(profile?.tieneTrabajadores),
      tieneTrabajadoresDependientes: n(profile?.tieneTrabajadoresDependientes),
      entregaEpp: n(profile?.entregaEpp),
      usaSustanciasQuimicas: n(profile?.usaSustanciasQuimicas),
      tieneExposiciones: n(profile?.tieneExposiciones),
      agentesRiesgo: profile?.agentesRiesgoDeclarados ? profile.agentesRiesgo : undefined,
      // El sistema conoce los vínculos: si existen, hay régimen de subcontratación. Si no, no se sabe.
      regimenSubcontratacion: relationships > 0 ? true : undefined,
      cargosRequierenLicencias: n(profile?.cargosRequierenLicencias),
      tareasConProcedimiento: n(profile?.tareasConProcedimiento),
    },
  };
  if (assignmentId) {
    const a = await db.workerAssignment.findUniqueOrThrow({ where: { id: assignmentId }, include: { worker: true } });
    facts.trabajador = { vinculo: a.worker.link };
    facts.asignacion = {
      requiereEpp: n(a.requiereEpp),
      operaEquiposOVehiculos: n(a.operaEquiposOVehiculos),
      tareasCriticas: a.tareasCriticasDeclaradas ? a.tareasCriticas : undefined,
      requiereAptitudEspecial: n(a.requiereAptitudEspecial),
      esAsignacionAFaena: a.siteId ? true : undefined,
    };
  }
  return facts;
}

/** Crea o actualiza los ítems de un checklist con el resultado del motor. Conserva decisiones manuales. */
async function syncChecklist(
  ctx: AccessContext,
  opts: { kind: "INGRESO_TRABAJADOR" | "LIBRO_EMPRESA"; organizationId: string; assignmentId?: string; contractId?: string; siteId?: string | null },
) {
  const templateCode = opts.kind === "INGRESO_TRABAJADOR" ? "CHECKLIST_INGRESO" : "LIBRO_DOCUMENTOS_LEGALES";
  const facts = await buildFacts(opts.organizationId, opts.assignmentId);
  const evaluated = await evaluateChecklist(ctx, templateCode, facts, {
    contractId: opts.contractId,
    siteId: opts.siteId ?? undefined,
  });

  const existing = opts.assignmentId
    ? await db.checklist.findUnique({ where: { assignmentId: opts.assignmentId } })
    : await db.checklist.findFirst({ where: { kind: "LIBRO_EMPRESA", organizationId: opts.organizationId } });

  const checklist =
    existing ??
    (await db.checklist.create({
      data: {
        kind: opts.kind,
        organizationId: opts.organizationId,
        assignmentId: opts.assignmentId ?? null,
        templateVersionId: evaluated.templateVersionId,
        evaluatedAt: evaluated.evaluatedAt,
      },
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

/** Recalcula el libro de la empresa y los checklists de las asignaciones activas de sus trabajadores. */
async function refreshOrganizationChecklists(ctx: AccessContext, organizationId: string) {
  const book = await db.checklist.findFirst({ where: { kind: "LIBRO_EMPRESA", organizationId } });
  if (book) await syncChecklist(ctx, { kind: "LIBRO_EMPRESA", organizationId });
  const assignments = await db.workerAssignment.findMany({
    where: { status: "ACTIVA", worker: { employerId: organizationId } },
    select: { id: true, contractId: true, siteId: true },
  });
  for (const a of assignments) {
    await syncChecklist(ctx, { kind: "INGRESO_TRABAJADOR", organizationId, assignmentId: a.id, contractId: a.contractId, siteId: a.siteId });
  }
}

// ---------- Escrituras ----------

export type NewWorkerInput = { employerId: string; rut: string; firstName: string; lastName: string; position: string; link: WorkerLink };

export async function createWorker(ctx: AccessContext, input: NewWorkerInput) {
  const m = ctx.memberships.find((x) => x.organizationId === input.employerId);
  if (!m || m.kind !== "CONTRATISTA" || !canWriteFor(ctx, input.employerId)) throw new AccessDenied();
  const rut = normalizeRut(input.rut);
  if (!rut) throw new ValidationError("El RUT no es válido. Revisa el número y el dígito verificador.");
  const exists = await db.worker.findUnique({ where: { employerId_rut: { employerId: input.employerId, rut } } });
  if (exists) throw new ValidationError("Ya registraste a un trabajador con este RUT.");
  const worker = await db.worker.create({
    data: {
      employerId: input.employerId,
      rut,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      position: input.position.trim(),
      link: input.link,
    },
    select: { id: true },
  });
  await audit({ action: "WORKER_CREATED", actorUserId: ctx.userId, organizationId: input.employerId, entityType: "worker", entityId: worker.id });
  return worker;
}

export type NewAssignmentInput = {
  workerId: string;
  contractId: string;
  siteId?: string | null;
  taskDescription?: string | null;
  startDate?: Date | null;
  requiereEpp?: boolean | null;
  operaEquiposOVehiculos?: boolean | null;
  tareasCriticas?: string[] | null;
  requiereAptitudEspecial?: boolean | null;
};

export async function createAssignment(ctx: AccessContext, input: NewAssignmentInput) {
  const worker = await db.worker.findUnique({ where: { id: input.workerId } });
  if (!worker || !canWriteFor(ctx, worker.employerId)) throw new AccessDenied();
  const contract = await getContract(ctx, input.contractId);
  if (!contract || contract.contratista.id !== worker.employerId) throw new AccessDenied("El contrato no es de tu empresa");
  if (input.siteId && !contract.sites.some((s) => s.site.id === input.siteId)) throw new AccessDenied("La faena no pertenece al contrato");

  const assignment = await db.workerAssignment.create({
    data: {
      workerId: worker.id,
      contractId: contract.id,
      siteId: input.siteId ?? null,
      taskDescription: input.taskDescription ?? null,
      startDate: input.startDate ?? null,
      requiereEpp: input.requiereEpp ?? null,
      operaEquiposOVehiculos: input.operaEquiposOVehiculos ?? null,
      tareasCriticas: input.tareasCriticas ?? [],
      tareasCriticasDeclaradas: input.tareasCriticas !== null && input.tareasCriticas !== undefined,
      requiereAptitudEspecial: input.requiereAptitudEspecial ?? null,
      createdById: ctx.userId,
    },
    select: { id: true },
  });
  await syncChecklist(ctx, {
    kind: "INGRESO_TRABAJADOR",
    organizationId: worker.employerId,
    assignmentId: assignment.id,
    contractId: contract.id,
    siteId: input.siteId,
  });
  await audit({ action: "ASSIGNMENT_CREATED", actorUserId: ctx.userId, organizationId: worker.employerId, entityType: "worker_assignment", entityId: assignment.id });
  return assignment;
}

/** Libro de documentos legales de la empresa (se crea al primer uso). */
export async function ensureCompanyBook(ctx: AccessContext, organizationId: string) {
  if (!ctx.memberships.some((m) => m.organizationId === organizationId)) throw new AccessDenied();
  const existing = await db.checklist.findFirst({ where: { kind: "LIBRO_EMPRESA", organizationId }, select: { id: true } });
  if (existing) return existing.id;
  return syncChecklist(ctx, { kind: "LIBRO_EMPRESA", organizationId });
}

/** Checklist con sus ítems, si la persona puede verlo. */
export async function getChecklist(ctx: AccessContext, checklistId: string) {
  if (!isUuid(checklistId)) return null;
  const c = await db.checklist.findFirst({
    where: {
      id: checklistId,
      OR: [
        { kind: "LIBRO_EMPRESA", organizationId: { in: ctx.memberships.map((m) => m.organizationId) } },
        // Una mandante ve el libro de una contratista solo si esta se lo autorizó.
        {
          kind: "LIBRO_EMPRESA",
          organization: {
            asContratista: { some: { mandanteId: { in: ids(ctx, "MANDANTE") }, sharesCompanyBook: true, status: "ACTIVA" } },
          },
        },
        { kind: "INGRESO_TRABAJADOR", assignment: assignmentScope(ctx) },
      ],
    },
    include: {
      assignment: { select: { contract: { select: { mandanteId: true } } } },
      organization: { select: { aiAssistEnabled: true } },
      templateVersion: { select: { version: true, template: { select: { name: true, statusVocabulary: true } } } },
      items: {
        orderBy: { position: "asc" },
        include: {
          requirementVersion: {
            select: {
              originalText: true,
              explanatoryText: true,
              expectedEvidence: true,
              legalReference: true,
              needsProfessionalReview: true,
              requirement: { select: { code: true, level: true } },
            },
          },
          decisions: { orderBy: { createdAt: "desc" }, take: 1 },
          evidence: {
            select: {
              id: true,
              versions: {
                where: { status: { not: "RETIRADA" } },
                orderBy: { version: "desc" },
                select: {
                  id: true, version: true, status: true, fileName: true, sizeBytes: true, issuedAt: true, expiresAt: true, createdAt: true,
                  aiSuggestions: {
                    orderBy: { createdAt: "desc" },
                    take: 1,
                    select: { id: true, status: true, fields: true, missingFields: true, provider: true, model: true, createdAt: true },
                  },
                  reviews: {
                    orderBy: { createdAt: "desc" },
                    select: { id: true, outcome: true, comment: true, createdAt: true, mandanteId: true, mandante: { select: { legalName: true } }, response: { select: { text: true, createdAt: true } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!c) return null;
  const mine = ctx.memberships.find((m) => m.organizationId === c.organizationId);
  const myMandantes = ids(ctx, "MANDANTE");
  // Mandantes que pueden revisar este checklist como la persona actual.
  let reviewAs: string[] = [];
  const reviewerOf = ctx.memberships.filter((m) => m.kind === "MANDANTE" && (m.role === "ORG_ADMIN" || m.role === "EVALUADOR")).map((m) => m.organizationId);
  if (c.kind === "INGRESO_TRABAJADOR") reviewAs = reviewerOf.filter((id) => id === c.assignment?.contract.mandanteId);
  else if (reviewerOf.length) {
    const rels = await db.contractorRelationship.findMany({
      where: { contratistaId: c.organizationId, mandanteId: { in: reviewerOf }, sharesCompanyBook: true, status: "ACTIVA" },
      select: { mandanteId: true },
    });
    reviewAs = rels.map((r) => r.mandanteId);
  }
  return {
    ...c,
    canUpload: !!mine && (WRITE_ROLES as readonly string[]).includes(mine.role),
    // Ayuda de IA: configurada en la instalación, autorizada por la empresa y solo para quien carga.
    aiEnabled: !!mine && (WRITE_ROLES as readonly string[]).includes(mine.role) && c.organization.aiAssistEnabled && getExtractor() !== null,
    reviewAs: reviewAs.map((id) => ({ id, legalName: ctx.memberships.find((m) => m.organizationId === id)!.legalName })),
    items: c.items.map((i) => ({
      ...i,
      applicability: effectiveApplicability(i),
      // Una mandante solo ve sus propias revisiones; la contratista ve las de todas sus mandantes.
      evidence: i.evidence && {
        ...i.evidence,
        versions: i.evidence.versions.map((v) => ({
          ...v,
          reviews: mine ? v.reviews : v.reviews.filter((r) => myMandantes.includes(r.mandanteId)),
          aiSuggestions: mine ? v.aiSuggestions : [],
        })),
      },
    })),
  };
}

export function effectiveApplicability(i: { computedApplicability: Applicability; manualApplicability: Applicability | null }) {
  return i.manualApplicability ?? i.computedApplicability;
}

/**
 * Decisión manual de aplicabilidad. Siempre exige motivo; queda en el historial y en la auditoría.
 * outcome = null quita la decisión manual y vuelve al resultado del motor.
 */
export async function decideApplicability(
  ctx: AccessContext,
  itemId: string,
  outcome: Applicability | null,
  reason: string,
  supportingNote?: string,
) {
  if (!isUuid(itemId)) throw new AccessDenied();
  const item = await db.checklistItem.findUnique({
    where: { id: itemId },
    include: { checklist: { include: { assignment: { include: { worker: true, contract: true } } } } },
  });
  if (!item) throw new AccessDenied();
  const cl = item.checklist;
  const allowed =
    cl.kind === "LIBRO_EMPRESA"
      ? canWriteFor(ctx, cl.organizationId)
      : !!cl.assignment && canDecideOnAssignment(ctx, cl.assignment.worker.employerId, cl.assignment.contract.mandanteId);
  if (!allowed) throw new AccessDenied();
  if (reason.trim().length < 10) throw new ValidationError("Explica el motivo (al menos 10 caracteres).");

  const actorOrg = ctx.memberships.find(
    (m) => m.organizationId === cl.organizationId || m.organizationId === cl.assignment?.contract.mandanteId,
  )?.organizationId;
  if (!actorOrg) throw new AccessDenied();

  await db.$transaction([
    db.applicabilityDecision.create({
      data: { itemId, outcome, reason: reason.trim(), supportingNote: supportingNote?.trim() || null, decidedById: ctx.userId, organizationId: actorOrg },
    }),
    db.checklistItem.update({ where: { id: itemId }, data: { manualApplicability: outcome } }),
    db.auditLog.create({
      data: {
        action: "APPLICABILITY_DECIDED",
        actorUserId: ctx.userId,
        organizationId: actorOrg,
        entityType: "checklist_item",
        entityId: itemId,
        metadata: { before: item.manualApplicability, after: outcome, reason: reason.trim() },
      },
    }),
  ]);
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

// ---------- Derechos de las personas sobre sus datos ----------

async function workerForAdmin(ctx: AccessContext, workerId: string) {
  if (!isUuid(workerId)) throw new AccessDenied();
  const w = await db.worker.findUnique({ where: { id: workerId }, select: { id: true, employerId: true } });
  // Responde la empresa empleadora: es quien registró los datos del trabajador.
  if (!w || !ctx.memberships.some((m) => m.organizationId === w.employerId && m.role === "ORG_ADMIN")) throw new AccessDenied();
  return w;
}

/** Todo lo que la plataforma guarda sobre un trabajador, para entregárselo si lo pide. */
export async function exportWorkerData(ctx: AccessContext, workerId: string) {
  const w = await workerForAdmin(ctx, workerId);
  const data = await db.worker.findUnique({
    where: { id: w.id },
    select: {
      rut: true, firstName: true, lastName: true, position: true, link: true, active: true, createdAt: true, updatedAt: true,
      employer: { select: { legalName: true, rut: true } },
      assignments: {
        select: {
          createdAt: true, status: true, startDate: true, endDate: true, taskDescription: true,
          contract: { select: { code: true, title: true, mandante: { select: { legalName: true } } } },
          site: { select: { name: true } },
          habilitations: { select: { outcome: true, reason: true, createdAt: true } },
          checklists: {
            select: {
              items: {
                select: {
                  requirementVersion: { select: { requirement: { select: { code: true } }, originalText: true } },
                  evidence: {
                    select: {
                      versions: {
                        select: {
                          version: true, status: true, fileName: true, mimeType: true, sizeBytes: true, sha256: true, issuedAt: true, expiresAt: true, note: true, createdAt: true,
                          reviews: { select: { outcome: true, comment: true, createdAt: true, response: { select: { text: true, createdAt: true } } } },
                          aiSuggestions: { select: { fields: true, status: true, createdAt: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  await audit({ action: "WORKER_DATA_EXPORTED", actorUserId: ctx.userId, organizationId: w.employerId, entityType: "worker", entityId: w.id });
  return { generatedAt: new Date().toISOString(), note: "Los archivos se entregan por separado; aquí se listan con su huella sha256 para identificarlos.", worker: data };
}

/**
 * Anonimiza los datos de identificación del trabajador (nombre, RUT, cargo) y lo que la IA leyó de sus documentos,
 * y finaliza sus asignaciones activas.
 * Los archivos cargados y su historial de revisión se conservan: son inmutables y pueden ser exigidos en auditorías;
 * su eliminación requiere una revisión aparte.
 */
export async function anonymizeWorker(ctx: AccessContext, workerId: string, reason: string) {
  const w = await workerForAdmin(ctx, workerId);
  if (reason.trim().length < 10) throw new ValidationError("Explica el motivo (al menos 10 caracteres).");
  await db.$transaction(async (tx) => {
    // Una persona anonimizada ya no puede seguir asignada a contratos.
    const ended = await tx.workerAssignment.updateMany({ where: { workerId: w.id, status: "ACTIVA" }, data: { status: "FINALIZADA", endDate: startOfToday() } });
    await tx.worker.update({
      where: { id: w.id },
      data: { rut: `ANON-${w.id.slice(0, 8)}`, firstName: "Persona", lastName: "anonimizada", position: "—", active: false },
    });
    await tx.aiSuggestion.updateMany({
      where: { version: { document: { checklistItem: { checklist: { assignment: { workerId: w.id } } } } } },
      data: { fields: [] },
    });
    await tx.auditLog.create({
      data: { action: "WORKER_ANONYMIZED", actorUserId: ctx.userId, organizationId: w.employerId, entityType: "worker", entityId: w.id, metadata: { reason: reason.trim(), assignmentsEnded: ended.count } },
    });
  });
}
