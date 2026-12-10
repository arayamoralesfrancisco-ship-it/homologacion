import "server-only";
import { MISSING, renderTemplate } from "./templates";
import { createHash, randomUUID } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext } from "./access";
import { ValidationError, ensureCompanyBook, getChecklist, saveCompanyProfile, type CompanyProfileInput } from "./workers";
import { notifyOrganization, notifyTeam } from "./notifications";
import { getStorage } from "./storage";
import type { ProfessionalRole } from "@/generated/prisma/client";

/**
 * Servicio Homologa Prevención: el cliente responde preguntas, la app prepara borradores
 * de los documentos que le faltan y un profesional del equipo los revisa, completa y aprueba.
 * Ningún documento llega al cliente sin aprobación de un profesional.
 */

/**
 * Documentos del catálogo (hoja «Documentos legales») que el equipo elabora, y quién los aprueba.
 * Los demás (contratos, liquidaciones, cotizaciones, etc.) los genera la propia empresa o un tercero.
 * shortcut: lista fija en código; cuando el equipo administre plantillas, moverla a la base de datos.
 */
export const GENERABLE: Record<string, ProfessionalRole> = {
  "DL-02": "ABOGADO",
  "DL-03": "ABOGADO",
  "DL-04": "PREVENCIONISTA",
  "DL-05": "PREVENCIONISTA",
  "DL-06": "PREVENCIONISTA",
  "DL-07": "PREVENCIONISTA",
  "DL-08": "PREVENCIONISTA",
  "DL-09": "PREVENCIONISTA",
  "DL-10": "PREVENCIONISTA",
  "DL-11": "PREVENCIONISTA",
  "DL-12": "PREVENCIONISTA",
  "DL-13": "PREVENCIONISTA",
  "DL-14": "PREVENCIONISTA",
  "DL-15": "PREVENCIONISTA",
  "DL-27": "PREVENCIONISTA",
  "DL-28": "PREVENCIONISTA",
  "DL-29": "PREVENCIONISTA",
};

export const TEMPLATE_VERSION = "plantilla-cl-v1";
/** Marca de lo que falta. Un documento con esta marca no se puede aprobar. */
export { MISSING };

export type RequestAnswers = {
  faena?: string;
  ubicacion?: string;
  contratante?: string; // mandante (contratista) o contratista principal (subcontratista)
  inicio?: string;
  trabajadores?: string;
  tareasCriticas?: string;
};

export type SubmitInput = {
  organizationId: string;
  need: string;
  answers: RequestAnswers;
  profile: CompanyProfileInput;
};

const clip = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n);

// ---------- Cliente ----------

export async function submitRequest(ctx: AccessContext, input: SubmitInput) {
  const m = ctx.memberships.find((x) => x.organizationId === input.organizationId);
  if (!m || m.role !== "ORG_ADMIN") throw new AccessDenied();
  const need = clip(input.need, 2000);
  if (need.length < 10) throw new ValidationError("Cuéntanos con un poco más de detalle qué necesitas.");
  const answers: RequestAnswers = {
    faena: clip(input.answers.faena, 200),
    ubicacion: clip(input.answers.ubicacion, 200),
    contratante: clip(input.answers.contratante, 200),
    inicio: clip(input.answers.inicio, 40),
    trabajadores: clip(input.answers.trabajadores, 20),
    tareasCriticas: clip(input.answers.tareasCriticas, 1000),
  };

  // Los datos de la empresa alimentan el motor de reglas: con ellos se sabe qué documentos le corresponden.
  await saveCompanyProfile(ctx, input.organizationId, input.profile);
  const checklistId = await ensureCompanyBook(ctx, input.organizationId);
  const book = await getChecklist(ctx, checklistId);
  if (!book) throw new AccessDenied();

  const missing = book.items.filter((i) => {
    // Falta si corresponde (o está por confirmar) y la empresa no tiene un documento vigente cargado.
    const hasDocument = i.evidence?.versions.some((v) => v.status === "VIGENTE");
    return !hasDocument && i.applicability !== "NO_APLICA";
  });
  const toGenerate = missing.filter((i) => GENERABLE[i.requirementVersion.requirement.code]);
  const toConfirm = missing.filter((i) => i.applicability === "REVISION").map((i) => i.requirementVersion.requirement.code);

  const org = await db.organization.findUniqueOrThrow({ where: { id: input.organizationId }, include: { companyProfile: true } });
  const request = await db.serviceRequest.create({
    data: {
      organizationId: input.organizationId,
      createdById: ctx.userId,
      need,
      answers: { ...answers, porConfirmar: toConfirm },
      documents: {
        create: toGenerate.map((i) => {
          const content = buildDraft({ org, need, answers, item: i.requirementVersion, applicability: i.applicability });
          return {
            organizationId: input.organizationId,
            requirementVersionId: i.requirementVersionId,
            code: i.requirementVersion.requirement.code,
            title: i.requirementVersion.originalText,
            reviewerRole: GENERABLE[i.requirementVersion.requirement.code],
            templateVersion: TEMPLATE_VERSION,
            versions: { create: { version: 1, content, sha256: sha(content) } },
          };
        }),
      },
    },
    include: { documents: { select: { id: true } } },
  });
  await audit({
    action: "SERVICE_REQUEST_CREATED",
    actorUserId: ctx.userId,
    organizationId: input.organizationId,
    entityType: "service_request",
    entityId: request.id,
    metadata: { documents: request.documents.length, porConfirmar: toConfirm },
  });
  await notifyOrganization({
    organizationId: input.organizationId,
    roles: ["ORG_ADMIN"],
    kind: "SOLICITUD",
    title: "Recibimos tu solicitud",
    body: request.documents.length
      ? `Estamos preparando ${request.documents.length} documentos. Un profesional los revisará antes de entregártelos.`
      : "Nuestro equipo revisará tu caso y te dirá qué documentos corresponden.",
    href: `/solicitudes/${request.id}`,
  });
  await notifyTeam({
    organizationId: input.organizationId,
    kind: "EQUIPO",
    title: request.documents.length
      ? `Se generaron ${request.documents.length} propuestas de documento para ${org.legalName}`
      : `Solicitud nueva de ${org.legalName} sin documentos propuestos`,
    body: need.slice(0, 140),
    href: `/equipo/solicitudes/${request.id}`,
  });
  return request.id;
}

export function listRequests(ctx: AccessContext) {
  return db.serviceRequest.findMany({
    where: { organizationId: { in: ctx.memberships.map((m) => m.organizationId) } },
    orderBy: { createdAt: "desc" },
    include: { documents: { select: { status: true } }, organization: { select: { legalName: true } } },
  });
}

/** Vista del cliente: estados y documentos entregados. Los borradores internos no se muestran. */
export async function getRequestForClient(ctx: AccessContext, id: string) {
  if (!isUuid(id)) return null;
  return db.serviceRequest.findFirst({
    where: { id, organizationId: { in: ctx.memberships.map((m) => m.organizationId) } },
    include: {
      organization: { select: { legalName: true } },
      documents: { orderBy: { code: "asc" }, select: { id: true, code: true, title: true, status: true, approvedAt: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
}

export async function clientReply(ctx: AccessContext, requestId: string, text: string) {
  const r = await getRequestForClient(ctx, requestId);
  if (!r) throw new AccessDenied();
  const body = clip(text, 2000);
  if (body.length < 2) throw new ValidationError("Escribe tu respuesta.");
  await db.serviceMessage.create({ data: { requestId, authorId: ctx.userId, fromTeam: false, text: body } });
  await db.serviceRequest.update({ where: { id: requestId }, data: { status: r.status === "ENTREGADA" ? "ENTREGADA" : "EN_ELABORACION" } });
  await db.serviceDocument.updateMany({ where: { requestId, status: "INFORMACION_PENDIENTE" }, data: { status: "EN_REVISION" } });
  await audit({ action: "SERVICE_CLIENT_REPLIED", actorUserId: ctx.userId, organizationId: r.organizationId, entityType: "service_request", entityId: requestId });
  await notifyTeam({
    organizationId: r.organizationId,
    kind: "EQUIPO",
    title: `${r.organization.legalName} respondió`,
    body: body.slice(0, 140),
    href: `/equipo/solicitudes/${requestId}`,
  });
}

/** Documentos entregados de las empresas de la persona (su expediente). */
export function listDelivered(ctx: AccessContext) {
  return db.serviceDocument.findMany({
    where: { status: "ENTREGADO", organizationId: { in: ctx.memberships.map((m) => m.organizationId) } },
    orderBy: { approvedAt: "desc" },
    select: { id: true, code: true, title: true, approvedAt: true, approvedVersion: true, sha256: true, requestId: true },
  });
}

// ---------- Equipo Homologa Prevención ----------

export async function professionalRoleOf(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { professionalRole: true, active: true } });
  return u?.active ? u.professionalRole : null;
}

async function requireTeam(ctx: AccessContext) {
  const role = await professionalRoleOf(ctx.userId);
  if (!role) throw new AccessDenied();
  return role;
}

export async function teamInbox(ctx: AccessContext) {
  const role = await requireTeam(ctx);
  const requests = await db.serviceRequest.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      organization: { select: { legalName: true, kind: true, isSubcontractor: true } },
      documents: { select: { status: true, reviewerRole: true } },
    },
  });
  return { role, requests };
}

export async function getRequestForTeam(ctx: AccessContext, id: string) {
  const role = await requireTeam(ctx);
  if (!isUuid(id)) return null;
  const request = await db.serviceRequest.findUnique({
    where: { id },
    include: {
      organization: { include: { companyProfile: true } },
      documents: { orderBy: { code: "asc" } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });
  return request && { role, request };
}

export async function getDocumentForTeam(ctx: AccessContext, id: string) {
  const role = await requireTeam(ctx);
  if (!isUuid(id)) return null;
  const doc = await db.serviceDocument.findUnique({
    where: { id },
    include: {
      request: { include: { organization: { select: { legalName: true } } } },
      versions: { orderBy: { version: "desc" } },
    },
  });
  return doc && { role, doc };
}

/** Guardar el contenido crea una versión nueva (el historial no se modifica). */
export async function saveDocumentContent(ctx: AccessContext, id: string, content: string) {
  await requireTeam(ctx);
  const text = content.replace(/\r\n/g, "\n").slice(0, 100_000);
  if (text.trim().length < 20) throw new ValidationError("El documento está vacío.");
  const doc = await db.serviceDocument.findUnique({ where: { id }, include: { versions: { orderBy: { version: "desc" }, take: 1 } } });
  if (!doc) throw new AccessDenied();
  if (doc.status === "ENTREGADO") throw new ValidationError("Este documento ya fue entregado. Para cambiarlo, crea una nueva solicitud.");
  if (doc.versions[0]?.content === text) return doc.currentVersion;
  const version = doc.currentVersion + 1;
  await db.$transaction([
    db.serviceDocumentVersion.create({ data: { documentId: id, version, content: text, sha256: sha(text), createdById: ctx.userId } }),
    db.serviceDocument.update({ where: { id, currentVersion: doc.currentVersion }, data: { currentVersion: version } }),
  ]);
  await audit({ action: "SERVICE_DOCUMENT_EDITED", actorUserId: ctx.userId, organizationId: doc.organizationId, entityType: "service_document", entityId: id, metadata: { version } });
  // Primer cambio del profesional: el cliente sabe que su documento ya está en manos del equipo.
  if (version === 2) {
    await notifyOrganization({
      organizationId: doc.organizationId,
      roles: ["ORG_ADMIN"],
      kind: "SOLICITUD",
      title: `Tu documento está en revisión: ${doc.title}`,
      href: `/solicitudes/${doc.requestId}`,
    });
  }
  return version;
}

export async function askClient(ctx: AccessContext, requestId: string, text: string) {
  await requireTeam(ctx);
  const body = clip(text, 2000);
  if (body.length < 5) throw new ValidationError("Escribe qué información necesitas del cliente.");
  const r = await db.serviceRequest.findUnique({ where: { id: requestId } });
  if (!r) throw new AccessDenied();
  await db.serviceMessage.create({ data: { requestId, authorId: ctx.userId, fromTeam: true, text: body } });
  await db.serviceRequest.update({ where: { id: requestId }, data: { status: "INFORMACION_PENDIENTE" } });
  await audit({ action: "SERVICE_INFO_REQUESTED", actorUserId: ctx.userId, organizationId: r.organizationId, entityType: "service_request", entityId: requestId });
  await notifyOrganization({
    organizationId: r.organizationId,
    roles: ["ORG_ADMIN"],
    kind: "SOLICITUD",
    title: "Te falta información para tu solicitud",
    body: body.slice(0, 140),
    href: `/solicitudes/${requestId}`,
  });
}

/**
 * Aprobación profesional: solo quien tiene el rol que corresponde al documento, y solo si no
 * quedan datos por completar. Genera el PDF, guarda su huella y lo entrega al cliente.
 */
export async function approveDocument(ctx: AccessContext, id: string, now = new Date()) {
  const role = await requireTeam(ctx);
  const doc = await db.serviceDocument.findUnique({
    where: { id },
    include: { versions: { orderBy: { version: "desc" }, take: 1 }, request: { include: { organization: { select: { legalName: true, rut: true } } } } },
  });
  if (!doc) throw new AccessDenied();
  if (doc.status === "ENTREGADO") throw new ValidationError("Este documento ya fue aprobado y entregado.");
  if (doc.reviewerRole !== role)
    throw new ValidationError(`Este documento lo aprueba un ${doc.reviewerRole === "ABOGADO" ? "abogado" : "prevencionista"}.`);
  const current = doc.versions[0];
  if (current.content.includes(MISSING)) throw new ValidationError("Aún quedan partes marcadas «[COMPLETAR…]». Complétalas antes de aprobar.");
  const approver = await db.user.findUniqueOrThrow({ where: { id: ctx.userId }, select: { name: true } });

  const pdf = await renderPdf({
    title: doc.title,
    org: doc.request.organization,
    content: current.content,
    approver: `${approver.name} (${role === "ABOGADO" ? "Abogado" : "Prevencionista de riesgos"})`,
    version: current.version,
    contentSha: current.sha256,
    date: now,
  });
  const storageKey = `servicio/${doc.organizationId}/${randomUUID()}.pdf`;
  await getStorage().put(storageKey, pdf, "application/pdf");
  const updated = await db.serviceDocument.updateMany({
    where: { id, status: { not: "ENTREGADO" }, currentVersion: current.version },
    data: { status: "ENTREGADO", approvedById: ctx.userId, approvedVersion: current.version, approvedAt: now, storageKey, sha256: sha(pdf) },
  });
  if (updated.count !== 1) throw new ValidationError("El documento cambió mientras lo aprobabas. Revísalo de nuevo.");

  const pending = await db.serviceDocument.count({ where: { requestId: doc.requestId, status: { not: "ENTREGADO" } } });
  if (pending === 0) await db.serviceRequest.update({ where: { id: doc.requestId }, data: { status: "ENTREGADA" } });
  await audit({
    action: "SERVICE_DOCUMENT_APPROVED",
    actorUserId: ctx.userId,
    organizationId: doc.organizationId,
    entityType: "service_document",
    entityId: id,
    metadata: { version: current.version, role, contentSha256: current.sha256, pdfSha256: sha(pdf), template: doc.templateVersion },
  });
  await notifyOrganization({
    organizationId: doc.organizationId,
    roles: ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL", "EVALUADOR", "LECTOR"],
    kind: "SOLICITUD",
    title: "Tu documento está listo",
    body: `${doc.title}: aprobado por un profesional y disponible para descargar.`,
    href: "/documentos",
  });
}

/** Descarga del documento entregado: cliente de esa empresa o profesional del equipo. Verifica la huella. */
export async function readDelivered(ctx: AccessContext, id: string, ip: string | null) {
  if (!isUuid(id)) return null;
  const doc = await db.serviceDocument.findUnique({ where: { id } });
  if (!doc || doc.status !== "ENTREGADO" || !doc.storageKey) return null;
  const isClient = ctx.memberships.some((m) => m.organizationId === doc.organizationId);
  if (!isClient && !(await professionalRoleOf(ctx.userId))) return null;
  const data = await getStorage().get(doc.storageKey);
  if (sha(data) !== doc.sha256) {
    await audit({ action: "SERVICE_DOCUMENT_INTEGRITY_FAILED", actorUserId: ctx.userId, entityType: "service_document", entityId: id, ip });
    throw new Error("El archivo almacenado no coincide con su huella de integridad.");
  }
  await audit({ action: "SERVICE_DOCUMENT_DOWNLOADED", actorUserId: ctx.userId, organizationId: doc.organizationId, entityType: "service_document", entityId: id, ip });
  return { data, fileName: `${doc.code}-v${doc.approvedVersion}.pdf` };
}

// ---------- Borrador y PDF ----------

type DraftInput = {
  org: {
    legalName: string;
    rut: string;
    kind: string;
    isSubcontractor: boolean;
    companyProfile: {
      economicActivity: string | null;
      dotacion: number | null;
      entregaEpp?: boolean | null;
      usaSustanciasQuimicas?: boolean | null;
      tieneExposiciones?: boolean | null;
      cargosRequierenLicencias?: boolean | null;
      tareasConProcedimiento?: boolean | null;
    } | null;
  };
  need: string;
  answers: RequestAnswers;
  item: { originalText: string; explanatoryText: string | null; expectedEvidence: string | null; legalReference: string | null; requirement: { code: string } };
  applicability: string;
};

const fill = (v: string | number | null | undefined, what: string) => (v === null || v === undefined || v === "" ? `${MISSING}: ${what}]` : String(v));

const antecedentes = (need: string, answers: RequestAnswers, applicability: string) => [
  ...(applicability === "REVISION" ? ["", "Aplicabilidad: requiere confirmación del profesional con los antecedentes del cliente."] : []),
  "",
  "ANTECEDENTES ENTREGADOS POR EL CLIENTE",
  `Necesidad: ${need}`,
  ...(answers.inicio ? [`Inicio estimado: ${answers.inicio}`] : []),
  ...(answers.trabajadores ? [`Trabajadores en la faena: ${answers.trabajadores}`] : []),
  ...(answers.tareasCriticas ? [`Tareas críticas declaradas: ${answers.tareasCriticas}`] : []),
];

/** Borrador a partir de los datos del cliente y la plantilla según la ley chilena; lo que falta queda marcado. */
export function buildDraft({ org, need, answers, item, applicability }: DraftInput) {
  const tipo = org.kind === "MANDANTE" ? "Mandante" : org.isSubcontractor ? "Subcontratista" : "Contratista";
  const p = org.companyProfile;
  const fromTemplate = renderTemplate(item.requirement.code, item.originalText, {
    empresa: org.legalName,
    rut: org.rut,
    tipo,
    actividad: p?.economicActivity ?? null,
    dotacion: p?.dotacion ?? null,
    faena: answers.faena || null,
    ubicacion: answers.ubicacion || null,
    contratante: answers.contratante || null,
    tareas: answers.tareasCriticas || null,
    epp: p?.entregaEpp ?? null,
    quimicos: p?.usaSustanciasQuimicas ?? null,
    exposiciones: p?.tieneExposiciones ?? null,
    licencias: p?.cargosRequierenLicencias ?? null,
    peligrosas: p?.tareasConProcedimiento ?? null,
  });
  if (fromTemplate) return [fromTemplate, ...antecedentes(need, answers, applicability)].join("\n");
  return [
    item.originalText.toUpperCase(),
    "",
    `Empresa: ${org.legalName} · RUT ${org.rut} · ${tipo}`,
    `Actividad: ${fill(org.companyProfile?.economicActivity, "actividad o rubro de la empresa")}`,
    `Dotación: ${fill(org.companyProfile?.dotacion, "número de trabajadores")}`,
    `Faena o centro de trabajo: ${fill(answers.faena, "nombre de la faena o centro de trabajo")}${answers.ubicacion ? ` (${answers.ubicacion})` : ""}`,
    ...(answers.contratante ? [`${org.isSubcontractor ? "Contratista principal" : "Mandante"}: ${answers.contratante}`] : []),
    "",
    "1. OBJETIVO",
    item.explanatoryText || item.originalText,
    "",
    "2. REFERENCIA NORMATIVA",
    `${item.legalReference ?? fill(null, "referencia normativa")} (verificar texto vigente en fuente oficial antes de aprobar).`,
    ...(applicability === "REVISION" ? ["Aplicabilidad: requiere confirmación del profesional con los antecedentes del cliente."] : []),
    "",
    "3. ALCANCE Y RESPONSABLES",
    `${MISSING}: a quién aplica, cargos responsables y su función]`,
    "",
    "4. DESARROLLO",
    `${MISSING}: contenido del documento elaborado por el profesional según los antecedentes del cliente]`,
    "",
    "5. REGISTROS Y RESPALDO",
    item.expectedEvidence || fill(null, "registros que deben quedar como respaldo"),
    "",
    "ANTECEDENTES ENTREGADOS POR EL CLIENTE",
    `Necesidad: ${need}`,
    ...(answers.inicio ? [`Inicio estimado: ${answers.inicio}`] : []),
    ...(answers.trabajadores ? [`Trabajadores en la faena: ${answers.trabajadores}`] : []),
    ...(answers.tareasCriticas ? [`Tareas críticas declaradas: ${answers.tareasCriticas}`] : []),
  ].join("\n");
}

async function renderPdf(d: { title: string; org: { legalName: string; rut: string }; content: string; approver: string; version: number; contentSha: string; date: Date }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(d.title);
  pdf.setCreator("Homologa Prevención");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [W, H, M, SIZE, LH] = [595, 842, 50, 10, 14];
  let page = pdf.addPage([W, H]);
  let y = H - M;
  const line = (text: string, f = font, size = SIZE, color = rgb(0.06, 0.15, 0.27)) => {
    if (y < M + 10) {
      page = pdf.addPage([W, H]);
      y = H - M;
    }
    page.drawText(text, { x: M, y, size, font: f, color });
    y -= LH;
  };
  const wrap = (text: string, f = font, size = SIZE) => {
    for (const para of winAnsi(text).split("\n")) {
      // Títulos (todo en mayúsculas, p. ej. «1. OBJETIVO») en negrita; el resto del párrafo igual en todas sus líneas.
      const pf = f === font && /^(\d+\.\s)?[A-Z\xC0-\xDE\s:,.()]{5,}$/.test(para.trim()) ? bold : f;
      if (!para.trim()) {
        y -= LH / 2;
        continue;
      }
      let cur = "";
      for (const word of para.split(/\s+/)) {
        const next = cur ? `${cur} ${word}` : word;
        if (f.widthOfTextAtSize(next, size) > W - 2 * M && cur) {
          line(cur, pf, size);
          cur = word;
        } else cur = next;
      }
      if (cur) line(cur, pf, size);
    }
  };
  wrap("Homologa Prevención", bold, 9);
  y -= 6;
  wrap(d.content);
  y -= LH;
  // La nota de aprobación no se corta entre páginas.
  if (y < M + 10 + 2 * LH) {
    page = pdf.addPage([W, H]);
    y = H - M;
  }
  wrap(
    `Aprobado por ${d.approver} el ${d.date.toLocaleDateString("es-CL", { timeZone: "America/Santiago" })}. ` +
      `Versión ${d.version}. Huella del contenido (SHA-256): ${d.contentSha}. ` +
      "La revisión profesional acredita el trabajo realizado y su alcance; no garantiza el resultado de una fiscalización.",
    font,
    8,
  );
  return Buffer.from(await pdf.save());
}

/** Las fuentes estándar de PDF solo admiten WinAnsi: se reemplaza lo que no cabe. */
function winAnsi(s: string) {
  return s.replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, "?");
}

const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
