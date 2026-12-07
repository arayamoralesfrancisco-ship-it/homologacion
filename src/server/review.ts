import "server-only";
import { db } from "./db";
import { AccessDenied, type AccessContext } from "./access";
import { ValidationError, effectiveApplicability } from "./workers";
import type { Applicability, HabilitationOutcome, ReviewOutcome } from "@/generated/prisma/client";
import { startOfToday } from "@/lib/dates";
import { notifyOrganization, ROLES } from "./notifications";

/**
 * Entrega 5: revisión de documentos, observaciones, habilitación y homologación.
 *
 * - Revisa la MANDANTE (administrador o evaluador): documentos de trabajadores asignados a sus contratos
 *   y el libro de la contratista solo si esta se lo compartió. Cada mandante revisa por su cuenta.
 * - Observar o rechazar exige decir qué corregir. La contratista corrige cargando una versión nueva,
 *   que vuelve a «en revisión».
 * - Habilitar (trabajador en una asignación) u homologar (empresa ante una mandante) es una decisión
 *   humana y solo se permite con todo aprobado y vigente. Si después algo vence o cambia,
 *   la decisión deja de valer por sí sola: queda «requiere revisión».
 * - Nada de esto depende del estado de pago.
 */

const REVIEWER_ROLES = ["ORG_ADMIN", "EVALUADOR"];
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export type ItemStatus = "NO_CORRESPONDE" | "POR_CONFIRMAR" | "FALTA" | "VENCIDO" | "EN_REVISION" | "APROBADO" | "OBSERVADO" | "RECHAZADO";


type StatusInput = {
  applicability: Applicability;
  current: { expiresAt: Date | null; reviews: { mandanteId: string; outcome: ReviewOutcome; createdAt: Date; response?: { createdAt: Date } | null }[] } | null;
};

export { startOfToday };

/** Estado de un requisito para una mandante dada. Función pura. */
export function itemStatus(item: StatusInput, mandanteId: string, today = startOfToday()): ItemStatus {
  if (item.applicability === "NO_APLICA") return "NO_CORRESPONDE";
  if (item.applicability === "REVISION") return "POR_CONFIRMAR";
  if (!item.current) return "FALTA";
  if (item.current.expiresAt && item.current.expiresAt < today) return "VENCIDO";
  const last = item.current.reviews
    .filter((r) => r.mandanteId === mandanteId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  if (!last || (last.outcome !== "APROBADO" && last.response)) return "EN_REVISION"; // respondida: vuelve a revisión
  return last.outcome;
}

export type Summary = Record<ItemStatus, number> & { total: number; complete: boolean };

export function summarize(statuses: ItemStatus[]): Summary {
  const s = { NO_CORRESPONDE: 0, POR_CONFIRMAR: 0, FALTA: 0, VENCIDO: 0, EN_REVISION: 0, APROBADO: 0, OBSERVADO: 0, RECHAZADO: 0 };
  statuses.forEach((x) => s[x]++);
  const required = statuses.length - s.NO_CORRESPONDE;
  // Completo solo si hay al menos un requisito exigible y todos están aprobados.
  return { ...s, total: statuses.length, complete: required > 0 && s.APROBADO === required };
}

export type EffectiveHabilitation = "HABILITADO" | "NO_HABILITADO" | "SIN_DECISION" | "REQUIERE_REVISION";


/** La habilitación vale mientras el cumplimiento siga completo. */
export function effectiveHabilitation(last: { outcome: HabilitationOutcome } | null, summary: Summary): EffectiveHabilitation {
  if (!last) return "SIN_DECISION";
  if (last.outcome === "NO_HABILITADO") return "NO_HABILITADO";
  return summary.complete ? "HABILITADO" : "REQUIERE_REVISION";
}

// ---------- Carga de ítems con documentos y revisiones ----------

export const itemsInclude = {
  orderBy: { position: "asc" as const },
  include: {
    requirementVersion: { select: { originalText: true, explanatoryText: true, requirement: { select: { code: true } } } },
    evidence: {
      select: {
        versions: {
          where: { status: "VIGENTE" as const },
          select: { id: true, expiresAt: true, reviews: { select: { mandanteId: true, outcome: true, createdAt: true, comment: true, response: { select: { createdAt: true } } } } },
        },
      },
    },
  },
};

type LoadedItem = {
  id: string;
  computedApplicability: Applicability;
  manualApplicability: Applicability | null;
  requirementVersion: { originalText: string; explanatoryText: string | null; requirement: { code: string } };
  evidence: { versions: { id: string; expiresAt: Date | null; reviews: { mandanteId: string; outcome: ReviewOutcome; createdAt: Date; comment: string | null; response?: { createdAt: Date } | null }[] }[] } | null;
};

export function statusesFor(items: LoadedItem[], mandanteId: string, today = startOfToday()) {
  return items.map((i) => {
    const current = i.evidence?.versions[0] ?? null;
    const status = itemStatus({ applicability: effectiveApplicability(i), current }, mandanteId, today);
    return {
      itemId: i.id,
      code: i.requirementVersion.requirement.code,
      text: i.requirementVersion.explanatoryText ?? i.requirementVersion.originalText,
      status,
    };
  });
}

function reviewerMembership(ctx: AccessContext, mandanteId: string) {
  return ctx.memberships.find((m) => m.organizationId === mandanteId && m.kind === "MANDANTE" && REVIEWER_ROLES.includes(m.role));
}

// ---------- Revisar un documento ----------

export async function reviewEvidence(
  ctx: AccessContext,
  input: { versionId: string; mandanteId: string; outcome: ReviewOutcome; comment?: string | null },
) {
  if (!isUuid(input.versionId) || !isUuid(input.mandanteId)) throw new AccessDenied();
  if (!reviewerMembership(ctx, input.mandanteId)) throw new AccessDenied("Solo un evaluador o administrador de la mandante revisa documentos.");
  const v = await db.evidenceVersion.findUnique({
    where: { id: input.versionId },
    include: {
      document: {
        include: { checklistItem: { include: { checklist: { include: { assignment: { include: { contract: true } } } } } } },
      },
    },
  });
  if (!v) throw new AccessDenied();
  const cl = v.document.checklistItem.checklist;
  let allowed = false;
  if (cl.kind === "INGRESO_TRABAJADOR") allowed = cl.assignment?.contract.mandanteId === input.mandanteId;
  else {
    allowed =
      (await db.contractorRelationship.count({
        where: { mandanteId: input.mandanteId, contratistaId: cl.organizationId, sharesCompanyBook: true, status: "ACTIVA" },
      })) > 0;
  }
  if (!allowed) throw new AccessDenied();
  if (v.status !== "VIGENTE") throw new ValidationError("Este documento fue reemplazado o retirado; revisa la versión actual.");
  if (effectiveApplicability(v.document.checklistItem) === "NO_APLICA") throw new ValidationError("Este requisito no corresponde.");
  const comment = input.comment?.trim() || null;
  if (input.outcome !== "APROBADO" && (!comment || comment.length < 10)) {
    throw new ValidationError("Explica qué debe corregir la empresa (al menos 10 caracteres).");
  }

  const review = await db.$transaction(async (tx) => {
    const review = await tx.evidenceReview.create({
      data: { versionId: v.id, mandanteId: input.mandanteId, outcome: input.outcome, comment, reviewerId: ctx.userId },
    });
    await tx.auditLog.create({
      data: {
        action: "EVIDENCE_REVIEWED",
        actorUserId: ctx.userId,
        organizationId: input.mandanteId,
        entityType: "evidence_version",
        entityId: v.id,
        metadata: { outcome: input.outcome, comment, contratistaId: cl.organizationId, itemId: v.document.checklistItemId },
      },
    });
    return review;
  });
  const mandanteName = ctx.memberships.find((m) => m.organizationId === input.mandanteId)!.legalName;
  await safeNotify(() =>
    notifyOrganization({
      organizationId: cl.organizationId,
      roles: ROLES.WRITERS,
      kind: input.outcome === "APROBADO" ? "DOCUMENTO_APROBADO" : "DOCUMENTO_OBSERVADO",
      title:
        input.outcome === "APROBADO"
          ? `${mandanteName} aprobó un documento`
          : `${mandanteName} pidió corregir un documento`,
      body: comment,
      href: cl.assignmentId ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${cl.organizationId}`,
      dedupKey: `revision:${review.id}`,
    }),
  );
  return review;
}

// ---------- Responder una observación (acción correctiva sin subir otro archivo) ----------

export async function respondToReview(ctx: AccessContext, input: { reviewId: string; text: string }) {
  if (!isUuid(input.reviewId)) throw new AccessDenied();
  const text = input.text.trim();
  if (text.length < 10 || text.length > 2000) throw new ValidationError("Explica qué corregiste o por qué el documento sí cumple (entre 10 y 2.000 caracteres).");
  const r = await db.evidenceReview.findUnique({
    where: { id: input.reviewId },
    include: {
      response: { select: { id: true } },
      mandante: { select: { legalName: true } },
      version: { include: { document: { include: { checklistItem: { include: { checklist: true } } } } } },
    },
  });
  if (!r) throw new AccessDenied();
  const doc = r.version.document;
  const m = ctx.memberships.find((x) => x.organizationId === doc.organizationId);
  if (!m || !ROLES.WRITERS.includes(m.role)) throw new AccessDenied();
  if (r.outcome === "APROBADO") throw new ValidationError("Este documento ya fue aprobado.");
  if (r.response) throw new ValidationError("Ya respondiste esta observación.");
  if (r.version.status !== "VIGENTE") throw new ValidationError("El documento fue reemplazado; la observación ya no aplica.");
  const newer = await db.evidenceReview.count({ where: { versionId: r.versionId, mandanteId: r.mandanteId, createdAt: { gt: r.createdAt } } });
  if (newer) throw new ValidationError("La mandante ya hizo una revisión más reciente.");

  const response = await db.$transaction(async (tx) => {
    const response = await tx.reviewResponse.create({ data: { reviewId: r.id, organizationId: doc.organizationId, authorId: ctx.userId, text } });
    await tx.auditLog.create({
      data: { action: "REVIEW_RESPONDED", actorUserId: ctx.userId, organizationId: doc.organizationId, entityType: "evidence_review", entityId: r.id, metadata: { mandanteId: r.mandanteId } },
    });
    return response;
  });
  const cl = doc.checklistItem.checklist;
  await safeNotify(() =>
    notifyOrganization({
      organizationId: r.mandanteId,
      roles: ROLES.REVIEWERS,
      kind: "DOCUMENTO_POR_REVISAR",
      title: `${m.legalName} respondió una observación`,
      body: text,
      href: cl.assignmentId ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${cl.organizationId}`,
      dedupKey: `respuesta:${response.id}`,
    }),
  );
  return response;
}

/** Un aviso que falla no debe deshacer la acción principal (ya guardada y auditada). */
export async function safeNotify(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error("No se pudo crear el aviso", e);
  }
}

// ---------- Habilitación del trabajador (por asignación) ----------

async function loadAssignmentForMandante(ctx: AccessContext, assignmentId: string) {
  if (!isUuid(assignmentId)) return null;
  const a = await db.workerAssignment.findUnique({
    where: { id: assignmentId },
    include: {
      worker: true,
      contract: { select: { id: true, mandanteId: true, contratistaId: true } },
      checklists: { include: { items: itemsInclude } },
      habilitations: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!a) return null;
  const visible =
    ctx.memberships.some((m) => m.organizationId === a.worker.employerId) ||
    ctx.memberships.some((m) => m.organizationId === a.contract.mandanteId);
  return visible ? a : null;
}

export async function getAssignmentCompliance(ctx: AccessContext, assignmentId: string) {
  const a = await loadAssignmentForMandante(ctx, assignmentId);
  if (!a) return null;
  const items = statusesFor(a.checklists[0]?.items ?? [], a.contract.mandanteId);
  const summary = summarize(items.map((i) => i.status));
  const last = a.habilitations[0] ?? null;
  return {
    mandanteId: a.contract.mandanteId,
    items,
    summary,
    state: effectiveHabilitation(last, summary),
    last,
    history: a.habilitations,
    canDecide: !!reviewerMembership(ctx, a.contract.mandanteId),
  };
}

// ---------- Homologación de la empresa (por relación mandante–contratista) ----------

export async function getCompanyHomologation(ctx: AccessContext, relationshipId: string) {
  if (!isUuid(relationshipId)) return null;
  const rel = await db.contractorRelationship.findUnique({
    where: { id: relationshipId },
    include: {
      mandante: { select: { id: true, legalName: true } },
      contratista: { select: { id: true, legalName: true } },
      habilitations: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!rel) return null;
  const isContratista = ctx.memberships.some((m) => m.organizationId === rel.contratistaId);
  const isMandante = ctx.memberships.some((m) => m.organizationId === rel.mandanteId);
  if (!isContratista && !isMandante) return null;

  const book = await db.checklist.findFirst({ where: { kind: "LIBRO_EMPRESA", organizationId: rel.contratistaId }, include: { items: itemsInclude } });
  // Sin autorización para ver el libro, la mandante no puede evaluarlo.
  const canSeeBook = isContratista || rel.sharesCompanyBook;
  const items = book && canSeeBook ? statusesFor(book.items, rel.mandanteId) : [];
  const summary = summarize(items.map((i) => i.status));
  const last = rel.habilitations[0] ?? null;
  return {
    relationship: { id: rel.id, mandante: rel.mandante, contratista: rel.contratista, sharesCompanyBook: rel.sharesCompanyBook, status: rel.status },
    bookId: book?.id ?? null,
    items,
    summary,
    state: effectiveHabilitation(last, summary),
    last,
    history: rel.habilitations,
    canDecide: !!reviewerMembership(ctx, rel.mandanteId) && rel.sharesCompanyBook,
  };
}

// ---------- Decidir ----------

export async function decideHabilitation(
  ctx: AccessContext,
  input: { scope: "ASIGNACION" | "EMPRESA"; subjectId: string; outcome: HabilitationOutcome; reason: string },
) {
  const view =
    input.scope === "ASIGNACION" ? await getAssignmentCompliance(ctx, input.subjectId) : await getCompanyHomologation(ctx, input.subjectId);
  if (!view || !view.canDecide) throw new AccessDenied();
  const mandanteId = "mandanteId" in view ? view.mandanteId : view.relationship.mandante.id;
  const reason = input.reason.trim();
  if (reason.length < 10) throw new ValidationError("Explica el motivo (al menos 10 caracteres).");
  if (input.outcome === "HABILITADO" && !view.summary.complete) {
    throw new ValidationError("Solo se puede habilitar cuando todos los requisitos que corresponden están aprobados y vigentes.");
  }
  const { complete, ...counts } = view.summary;
  const decision = await db.$transaction(async (tx) => {
    const d = await tx.habilitationDecision.create({
      data: {
        scope: input.scope,
        assignmentId: input.scope === "ASIGNACION" ? input.subjectId : null,
        relationshipId: input.scope === "EMPRESA" ? input.subjectId : null,
        mandanteId,
        outcome: input.outcome,
        reason,
        snapshot: { ...counts, complete },
        decidedById: ctx.userId,
      },
    });
    await tx.auditLog.create({
      data: {
        action: input.scope === "ASIGNACION" ? "WORKER_HABILITATION_DECIDED" : "COMPANY_HOMOLOGATION_DECIDED",
        actorUserId: ctx.userId,
        organizationId: mandanteId,
        entityType: input.scope === "ASIGNACION" ? "worker_assignment" : "contractor_relationship",
        entityId: input.subjectId,
        metadata: { before: view.last?.outcome ?? null, after: input.outcome, reason },
      },
    });
    return d;
  });
  const contratistaId =
    "relationship" in view
      ? view.relationship.contratista.id
      : (await db.workerAssignment.findUniqueOrThrow({ where: { id: input.subjectId }, include: { worker: true } })).worker.employerId;
  const mandanteName = ctx.memberships.find((m) => m.organizationId === mandanteId)!.legalName;
  const what = input.scope === "ASIGNACION" ? "un trabajador" : "tu empresa";
  await safeNotify(() =>
    notifyOrganization({
      organizationId: contratistaId,
      roles: ROLES.WRITERS,
      kind: "HABILITACION",
      title: `${mandanteName}: ${input.outcome === "HABILITADO" ? "habilitó" : "no habilitó"} a ${what}`,
      body: reason,
      href: input.scope === "ASIGNACION" ? `/asignaciones/${input.subjectId}` : `/homologacion/${input.subjectId}`,
      dedupKey: `habilitacion:${decision.id}`,
    }),
  );
  return decision;
}

// ---------- Bandeja de revisión de la mandante ----------

/** Documentos vigentes que esta mandante aún no revisa (de sus contratos y de libros compartidos con ella). */
export async function listReviewInbox(ctx: AccessContext) {
  const mandanteIds = ctx.memberships.filter((m) => m.kind === "MANDANTE" && REVIEWER_ROLES.includes(m.role)).map((m) => m.organizationId);
  if (!mandanteIds.length) return [];
  const today = startOfToday();
  const versions = await db.evidenceVersion.findMany({
    where: {
      status: "VIGENTE",
      document: {
        checklistItem: {
          checklist: {
            OR: [
              { kind: "INGRESO_TRABAJADOR", assignment: { contract: { mandanteId: { in: mandanteIds } } } },
              {
                kind: "LIBRO_EMPRESA",
                organization: { asContratista: { some: { mandanteId: { in: mandanteIds }, sharesCompanyBook: true, status: "ACTIVA" } } },
              },
            ],
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    include: {
      reviews: { where: { mandanteId: { in: mandanteIds } }, orderBy: { createdAt: "desc" }, select: { mandanteId: true, outcome: true, response: { select: { text: true } } } },
      document: {
        include: {
          organization: { select: { legalName: true } },
          checklistItem: {
            include: {
              requirementVersion: { select: { originalText: true, explanatoryText: true, requirement: { select: { code: true } } } },
              checklist: {
                include: {
                  assignment: { include: { worker: { select: { firstName: true, lastName: true } }, contract: { select: { code: true, mandanteId: true } } } },
                  organization: { select: { asContratista: { where: { mandanteId: { in: mandanteIds }, sharesCompanyBook: true, status: "ACTIVA" }, select: { mandanteId: true } } } },
                },
              },
            },
          },
        },
      },
    },
  });

  const out = [];
  for (const v of versions) {
    const item = v.document.checklistItem;
    if (effectiveApplicability(item) === "NO_APLICA") continue;
    const cl = item.checklist;
    const forMandantes = cl.kind === "INGRESO_TRABAJADOR" ? [cl.assignment!.contract.mandanteId] : cl.organization.asContratista.map((r) => r.mandanteId);
    for (const mandanteId of forMandantes) {
      if (!mandanteIds.includes(mandanteId)) continue;
      const last = v.reviews.find((r) => r.mandanteId === mandanteId);
      if (last && !(last.outcome !== "APROBADO" && last.response)) continue; // revisado y sin respuesta nueva
      out.push({
        versionId: v.id,
        mandanteId,
        uploadedAt: v.createdAt,
        expired: !!v.expiresAt && v.expiresAt < today,
        response: last?.response?.text ?? null,
        contratista: v.document.organization.legalName,
        code: item.requirementVersion.requirement.code,
        text: item.requirementVersion.explanatoryText ?? item.requirementVersion.originalText,
        subject: cl.assignment ? `${cl.assignment.worker.firstName} ${cl.assignment.worker.lastName} · ${cl.assignment.contract.code}` : "Documentos de la empresa",
        href: cl.assignment ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${cl.organizationId}`,
      });
    }
  }
  return out;
}

/** Estado de homologación de cada relación visible (para listas). */
export async function listHomologations(ctx: AccessContext) {
  const myIds = ctx.memberships.map((m) => m.organizationId);
  const rels = await db.contractorRelationship.findMany({
    where: { OR: [{ mandanteId: { in: myIds } }, { contratistaId: { in: myIds } }] },
    select: { id: true },
  });
  const out = [];
  for (const r of rels) {
    const h = await getCompanyHomologation(ctx, r.id);
    if (h) out.push({ ...h.relationship, state: h.state, summary: h.summary });
  }
  return out;
}

/** Para la contratista: documentos vigentes cuya última revisión de alguna mandante pide corregir. */
export async function listObservations(ctx: AccessContext) {
  const orgIds = ctx.memberships.filter((m) => m.kind === "CONTRATISTA").map((m) => m.organizationId);
  if (!orgIds.length) return [];
  const versions = await db.evidenceVersion.findMany({
    where: { status: "VIGENTE", document: { organizationId: { in: orgIds } }, reviews: { some: { outcome: { not: "APROBADO" } } } },
    include: {
      reviews: { orderBy: { createdAt: "desc" }, include: { mandante: { select: { legalName: true } }, response: { select: { text: true, createdAt: true } } } },
      document: {
        include: {
          checklistItem: {
            include: {
              requirementVersion: { select: { originalText: true, explanatoryText: true, requirement: { select: { code: true } } } },
              checklist: { include: { assignment: { include: { worker: { select: { firstName: true, lastName: true } }, contract: { select: { code: true } } } } } },
            },
          },
        },
      },
    },
  });
  const out = [];
  for (const v of versions) {
    const latestByMandante = new Map<string, (typeof v.reviews)[number]>();
    for (const r of v.reviews) if (!latestByMandante.has(r.mandanteId)) latestByMandante.set(r.mandanteId, r);
    const item = v.document.checklistItem;
    const cl = item.checklist;
    for (const r of latestByMandante.values()) {
      if (r.outcome === "APROBADO" || r.response) continue; // respondida: ahora la tiene la mandante
      out.push({
        reviewId: r.id,
        outcome: r.outcome,
        comment: r.comment,
        mandante: r.mandante.legalName,
        reviewedAt: r.createdAt,
        code: item.requirementVersion.requirement.code,
        text: item.requirementVersion.explanatoryText ?? item.requirementVersion.originalText,
        subject: cl.assignment ? `${cl.assignment.worker.firstName} ${cl.assignment.worker.lastName} · ${cl.assignment.contract.code}` : "Documentos de la empresa",
        href: cl.assignment ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${cl.organizationId}`,
      });
    }
  }
  return out;
}
