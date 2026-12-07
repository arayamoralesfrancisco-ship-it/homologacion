import "server-only";
import { db } from "./db";
import type { AccessContext } from "./access";
import { effectiveApplicability } from "./workers";
import { effectiveHabilitation, itemsInclude, listObservations, listReviewInbox, statusesFor, summarize } from "./review";
import { EXPIRY_WINDOW_DAYS } from "./notifications";
import { addDays, startOfToday } from "@/lib/dates";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Vistas agregadas para Inicio, Pendientes e Informes. Siempre filtradas por lo que la persona puede ver.
 */

const ids = (ctx: AccessContext, kind: "MANDANTE" | "CONTRATISTA") =>
  ctx.memberships.filter((m) => m.kind === kind).map((m) => m.organizationId);

function assignmentScope(ctx: AccessContext): Prisma.WorkerAssignmentWhereInput {
  return {
    OR: [{ worker: { employerId: { in: ids(ctx, "CONTRATISTA") } } }, { contract: { mandanteId: { in: ids(ctx, "MANDANTE") } } }],
  };
}

/** Estado de cada asignación visible: cumplimiento y habilitación ante la mandante del contrato. */
export type ReportFilter = { contractId?: string; siteId?: string; from?: Date; to?: Date };

export async function listAssignmentStates(ctx: AccessContext, filter: ReportFilter = {}) {
  const today = startOfToday();
  const rows = await db.workerAssignment.findMany({
    where: {
      AND: [
        assignmentScope(ctx),
        filter.contractId ? { contractId: filter.contractId } : {},
        filter.siteId ? { siteId: filter.siteId } : {},
        // Período: asignaciones creadas entre las fechas (ambas incluidas).
        filter.from || filter.to ? { createdAt: { ...(filter.from && { gte: filter.from }), ...(filter.to && { lt: addDays(filter.to, 1) }) } } : {},
      ],
    },
    include: {
      worker: { select: { id: true, rut: true, firstName: true, lastName: true, position: true, employer: { select: { legalName: true } } } },
      contract: { select: { id: true, code: true, title: true, mandanteId: true, mandante: { select: { legalName: true } } } },
      site: { select: { name: true } },
      checklists: { include: { items: itemsInclude } },
      habilitations: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: [{ worker: { lastName: "asc" } }, { createdAt: "asc" }],
  });
  return rows.map((a) => {
    const items = statusesFor(a.checklists[0]?.items ?? [], a.contract.mandanteId, today);
    const summary = summarize(items.map((i) => i.status));
    return {
      assignmentId: a.id,
      status: a.status,
      worker: a.worker,
      contract: a.contract,
      site: a.site,
      items,
      summary,
      habilitation: effectiveHabilitation(a.habilitations[0] ?? null, summary),
      lastDecisionAt: a.habilitations[0]?.createdAt ?? null,
      canDecide: ctx.memberships.some(
        (m) => m.organizationId === a.contract.mandanteId && (m.role === "ORG_ADMIN" || m.role === "EVALUADOR"),
      ),
    };
  });
}

/** Documentos vigentes vencidos o que vencen dentro de la ventana, visibles para la persona. */
export async function listExpiring(ctx: AccessContext, days = EXPIRY_WINDOW_DAYS) {
  const today = startOfToday();
  const contratistas = ids(ctx, "CONTRATISTA");
  const mandantes = ids(ctx, "MANDANTE");
  const versions = await db.evidenceVersion.findMany({
    where: {
      status: "VIGENTE",
      expiresAt: { not: null, lte: addDays(today, days) },
      document: {
        checklistItem: {
          checklist: {
            OR: [
              { organizationId: { in: contratistas } },
              { kind: "INGRESO_TRABAJADOR", assignment: { contract: { mandanteId: { in: mandantes } } } },
              {
                kind: "LIBRO_EMPRESA",
                organization: { asContratista: { some: { mandanteId: { in: mandantes }, sharesCompanyBook: true, status: "ACTIVA" } } },
              },
            ],
          },
        },
      },
    },
    orderBy: { expiresAt: "asc" },
    include: {
      document: {
        include: {
          organization: { select: { legalName: true } },
          checklistItem: {
            include: {
              requirementVersion: { select: { originalText: true, explanatoryText: true, requirement: { select: { code: true } } } },
              checklist: { include: { assignment: { include: { worker: { select: { firstName: true, lastName: true, rut: true } }, contract: { select: { id: true, code: true } } } } } },
            },
          },
        },
      },
    },
  });
  return versions.map((v) => {
    const item = v.document.checklistItem;
    const cl = item.checklist;
    return {
      versionId: v.id,
      expiresAt: v.expiresAt!,
      expired: v.expiresAt! < today,
      daysLeft: Math.round((v.expiresAt!.getTime() - today.getTime()) / 86400000),
      company: v.document.organization.legalName,
      code: item.requirementVersion.requirement.code,
      text: item.requirementVersion.explanatoryText ?? item.requirementVersion.originalText,
      worker: cl.assignment ? `${cl.assignment.worker.firstName} ${cl.assignment.worker.lastName}` : null,
      workerRut: cl.assignment?.worker.rut ?? null,
      contract: cl.assignment?.contract.code ?? null,
      contractId: cl.assignment?.contract.id ?? null,
      siteId: cl.assignment?.siteId ?? null,
      subject: cl.assignment ? `${cl.assignment.worker.firstName} ${cl.assignment.worker.lastName} · ${cl.assignment.contract.code}` : "Documentos de la empresa",
      href: cl.assignment ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${cl.organizationId}`,
    };
  });
}

/** Para la contratista: requisitos sin documento o por confirmar, agrupados por asignación o libro. */
export async function listMissing(ctx: AccessContext) {
  const contratistas = ids(ctx, "CONTRATISTA");
  if (!contratistas.length) return [];
  const checklists = await db.checklist.findMany({
    where: { organizationId: { in: contratistas }, OR: [{ kind: "LIBRO_EMPRESA" }, { assignment: { status: "ACTIVA" } }] },
    include: {
      items: { include: { evidence: { select: { versions: { where: { status: "VIGENTE" }, select: { id: true } } } } } },
      assignment: { include: { worker: { select: { firstName: true, lastName: true } }, contract: { select: { code: true } } } },
      organization: { select: { legalName: true } },
    },
  });
  return checklists
    .map((cl) => {
      let missing = 0;
      let toConfirm = 0;
      for (const i of cl.items) {
        const a = effectiveApplicability(i);
        if (a === "REVISION") toConfirm++;
        else if (a === "APLICA" && !i.evidence?.versions.length) missing++;
      }
      return {
        checklistId: cl.id,
        subject: cl.assignment
          ? `${cl.assignment.worker.firstName} ${cl.assignment.worker.lastName} · ${cl.assignment.contract.code}`
          : `Documentos de ${cl.organization.legalName}`,
        href: cl.assignment ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${cl.organizationId}`,
        missing,
        toConfirm,
      };
    })
    .filter((x) => x.missing + x.toConfirm > 0)
    .sort((a, b) => b.missing - a.missing);
}

/** Resumen para la página de Inicio. Sin porcentajes: solo conteos accionables. */
export async function getOverview(ctx: AccessContext) {
  const isContratista = ids(ctx, "CONTRATISTA").length > 0;
  const isReviewer = ctx.memberships.some((m) => m.kind === "MANDANTE" && (m.role === "ORG_ADMIN" || m.role === "EVALUADOR"));
  const [assignments, expiring, observations, inbox, missing] = await Promise.all([
    listAssignmentStates(ctx),
    listExpiring(ctx),
    isContratista ? listObservations(ctx) : Promise.resolve([]),
    isReviewer ? listReviewInbox(ctx) : Promise.resolve([]),
    isContratista ? listMissing(ctx) : Promise.resolve([]),
  ]);
  const active = assignments.filter((a) => a.status === "ACTIVA");
  return {
    isContratista,
    isReviewer,
    habilitados: active.filter((a) => a.habilitation === "HABILITADO").length,
    asignacionesActivas: active.length,
    listasParaHabilitar: active.filter((a) => a.canDecide && a.summary.complete && a.habilitation !== "HABILITADO"),
    requierenRevision: active.filter((a) => a.habilitation === "REQUIERE_REVISION"),
    vencidos: expiring.filter((e) => e.expired),
    porVencer: expiring.filter((e) => !e.expired),
    observations,
    inbox,
    missing,
    documentosFaltantes: missing.reduce((n, m) => n + m.missing, 0),
    porConfirmar: missing.reduce((n, m) => n + m.toConfirm, 0),
  };
}
