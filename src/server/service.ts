import "server-only";
import { MISSING, renderTemplate } from "./templates";
import { createHash, randomUUID } from "node:crypto";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext } from "./access";
import { ValidationError, ensureCompanyBook, getChecklist, saveCompanyProfile, type CompanyProfileInput } from "./company";
import { notifyOrganization, notifyTeam } from "./notifications";
import { MAX_FILE_BYTES, getStorage } from "./storage";
import type { ProfessionalRole } from "@/generated/prisma/client";
import { MOTIVOS, homologacionFor, type Motivo } from "@/lib/motivos";

/**
 * Servicio Homologa Prevención: el cliente responde preguntas, la app prepara borradores
 * de los documentos que le faltan y un profesional del equipo los revisa, completa y aprueba.
 * Ningún documento llega al cliente sin aprobación de un profesional.
 */

/**
 * Documentos del catálogo (hoja «Documentos legales») que el equipo elabora, y quién los firma.
 * Por ahora el equipo es un prevencionista de riesgos habilitado por la SEREMI: firma todos (D20).
 * Son todos los de prevención de riesgos. Los demás (contratos, liquidaciones, cotizaciones, mutualidad,
 * Mi DT) los emite la propia empresa o un tercero.
 * shortcut: lista fija en código; cuando el equipo administre plantillas, moverla a la base de datos.
 */
export const GENERABLE: Record<string, ProfessionalRole> = {
  "DL-02": "PREVENCIONISTA",
  "DL-03": "PREVENCIONISTA",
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
  "DL-17": "PREVENCIONISTA",
  "DL-18": "PREVENCIONISTA",
  "DL-19": "PREVENCIONISTA",
  "DL-20": "PREVENCIONISTA",
  "DL-26": "PREVENCIONISTA",
  "DL-27": "PREVENCIONISTA",
  "DL-28": "PREVENCIONISTA",
  "DL-29": "PREVENCIONISTA",
};

export const TEMPLATE_VERSION = "plantilla-cl-v3";
/** Marca de lo que falta. Un documento con esta marca no se puede aprobar. */
export { MISSING };

export type RequestAnswers = {
  faena?: string;
  ubicacion?: string;
  contratante?: string; // mandante (contratista) o contratista principal (subcontratista)
  inicio?: string;
  trabajadores?: string;
  tareasCriticas?: string;
  comentarios?: string; // «¿Algo más que quieras contarnos?», al final del formulario
  motivos?: Motivo[]; // para qué necesita los documentos
};

export type SubmitInput = {
  organizationId: string;
  need: string;
  answers: RequestAnswers;
  profile: CompanyProfileInput;
};

const clip = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n);

// ---------- Cliente ----------

/** Tope por empresa: evita que se llene la bandeja del prevencionista. */
export const MAX_REQUESTS_PER_DAY = 3;

export async function submitRequest(ctx: AccessContext, input: SubmitInput) {
  const m = ctx.memberships.find((x) => x.organizationId === input.organizationId);
  if (!m || m.role !== "ORG_ADMIN") throw new AccessDenied();
  const today = await db.serviceRequest.count({ where: { organizationId: input.organizationId, createdAt: { gt: new Date(Date.now() - 24 * 3600 * 1000) } } });
  if (today >= MAX_REQUESTS_PER_DAY) throw new ValidationError("Ya enviaste varias solicitudes hoy. Si necesitas algo más, escríbenos en una de ellas.");
  const need = clip(input.need, 2000);
  if (need.length < 10) throw new ValidationError("Cuéntanos con un poco más de detalle qué necesitas.");
  const answers: RequestAnswers = {
    faena: clip(input.answers.faena, 200),
    ubicacion: clip(input.answers.ubicacion, 200),
    contratante: clip(input.answers.contratante, 200),
    inicio: clip(input.answers.inicio, 40),
    trabajadores: clip(input.answers.trabajadores, 20),
    tareasCriticas: clip(input.answers.tareasCriticas, 1000),
    comentarios: clip(input.answers.comentarios, 2000),
    motivos: (input.answers.motivos ?? []).filter((m) => m in MOTIVOS),
  };

  // Los datos de la empresa alimentan el motor de reglas: con ellos se sabe qué documentos le corresponden.
  await saveCompanyProfile(ctx, input.organizationId, input.profile);
  const checklistId = await ensureCompanyBook(ctx, input.organizationId);
  const book = await getChecklist(ctx, checklistId);
  if (!book) throw new AccessDenied();

  // Nosotros creamos todos los documentos: no se exige ni se descuenta lo que el cliente haya subido.
  const missing = book.items.filter((i) => i.applicability !== "NO_APLICA");
  // Lo que el equipo ya tiene en revisión o ya entregó a esta empresa no se vuelve a preparar.
  const existing = await db.serviceDocument.findMany({ where: { organizationId: input.organizationId }, select: { code: true }, distinct: ["code"] });
  const already = new Set(existing.map((d) => d.code));
  const toGenerate = missing.filter((i) => GENERABLE[i.requirementVersion.requirement.code] && !already.has(i.requirementVersion.requirement.code));
  const toConfirm = missing.filter((i) => i.applicability === "REVISION").map((i) => i.requirementVersion.requirement.code);

  const org = await db.organization.findUniqueOrThrow({ where: { id: input.organizationId }, include: { companyProfile: true } });
  // Documentos de homologación según para qué los necesita. Los de cada obra o evento se preparan en cada solicitud;
  // los de la empresa (matriz legal, programa anual…), una sola vez.
  const personas = Number.parseInt(answers.trabajadores ?? "", 10);
  const extra = homologacionFor({
    motivos: answers.motivos ?? [],
    isMandante: org.kind === "MANDANTE",
    tareasCriticas: !!answers.tareasCriticas || org.companyProfile?.tareasConProcedimiento === true,
    entregaEpp: org.companyProfile?.entregaEpp ?? null,
    personas: Number.isFinite(personas) ? personas : (org.companyProfile?.dotacion ?? null),
  }).filter((code) => HOMOLOGACION[code].porFaena || !already.has(code));
  const request = await db.serviceRequest.create({
    data: {
      organizationId: input.organizationId,
      createdById: ctx.userId,
      need,
      answers: { ...answers, porConfirmar: toConfirm },
      documents: {
        create: [
          ...toGenerate.map((i) => {
          const content = buildDraft({ org, need, answers, item: i.requirementVersion });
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
          ...extra.map((code) => {
            const h = HOMOLOGACION[code];
            const content = buildDraft({ org, need, answers, item: homologacionItem(code) });
            return { organizationId: input.organizationId, code, title: h.title, reviewerRole: "PREVENCIONISTA" as const, templateVersion: TEMPLATE_VERSION, versions: { create: { version: 1, content, sha256: sha(content) } } };
          }),
        ],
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
  // Si ya se entregó todo (p. ej. el equipo preguntó algo después de entregar), la solicitud vuelve a «entregada».
  const done = r.documents.length > 0 && r.documents.every((d) => d.status === "ENTREGADO");
  await db.serviceRequest.update({ where: { id: requestId }, data: { status: done ? "ENTREGADA" : "EN_ELABORACION" } });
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
    select: { id: true, code: true, title: true, approvedAt: true, approvedById: true, approvedVersion: true, deliveredFileNumber: true, mimeType: true, sha256: true, requestId: true },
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
  const include = {
    organization: { select: { legalName: true, kind: true, isSubcontractor: true } },
    documents: { select: { status: true, reviewerRole: true } },
  } as const;
  // Todas las abiertas (nunca se pierde una pendiente) y solo las últimas entregadas.
  const [open, done] = await Promise.all([
    db.serviceRequest.findMany({ where: { status: { not: "ENTREGADA" } }, orderBy: { createdAt: "desc" }, include }),
    db.serviceRequest.findMany({ where: { status: "ENTREGADA" }, orderBy: { createdAt: "desc" }, take: 50, include }),
  ]);
  return { role, requests: [...open, ...done] };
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
      request: { include: { organization: { select: { legalName: true, companyProfile: { select: { dotacion: true } } } } } },
      versions: { orderBy: { version: "desc" } },
      files: { orderBy: { number: "desc" } },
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

/** Documentos que el profesional puede agregar a mano a una solicitud, con su nombre del catálogo vigente. */
export async function listGenerable() {
  const reqs = await db.requirement.findMany({
    where: { ownerOrganizationId: null, code: { in: Object.keys(GENERABLE) } },
    orderBy: { code: "asc" },
    select: { code: true, versions: { where: { status: "APROBADA", validTo: null }, orderBy: { version: "desc" }, take: 1 } },
  });
  return reqs.filter((r) => r.versions.length).map((r) => ({ code: r.code, version: r.versions[0] }));
}

/**
 * Otros documentos que piden las mandantes para homologar a una empresa y que valida el prevencionista,
 * fuera de la hoja «Documentos legales» del catálogo. El borrador es una guía genérica: el prevencionista lo completa.
 */
export const HOMOLOGACION: Record<string, { title: string; objetivo: string; referencia: string; registros: string; soloMandante?: boolean; porFaena?: boolean }> = {
  "HP-01": { title: "Análisis Seguro de Trabajo (AST) por tarea crítica", objetivo: "Identificar paso a paso los peligros de una tarea crítica y las medidas de control antes de ejecutarla.", referencia: "Ley 16.744, art. 68; DS 44 (2024), gestión preventiva de los riesgos laborales", registros: "AST firmado por el supervisor y los trabajadores que ejecutan la tarea.", porFaena: true },
  "HP-02": { title: "Plan de Seguridad y Salud en el Trabajo de la obra o faena", objetivo: "Definir cómo se controlarán los riesgos durante el contrato: organización, responsables, actividades preventivas y seguimiento.", referencia: "Ley 16.744; Ley 20.123; DS 76 (2006); DS 44 (2024)", registros: "Plan firmado, cronograma de actividades y registros de cumplimiento.", porFaena: true },
  "HP-03": { title: "Matriz de requisitos legales en seguridad y salud en el trabajo", objetivo: "Listar las normas de seguridad y salud que aplican a la empresa y cómo se cumple cada una.", referencia: "Ley 16.744 y sus reglamentos; DS 594 (1999); DS 44 (2024)", registros: "Matriz revisada al menos una vez al año." },
  "HP-04": { title: "Matriz de elementos de protección personal (EPP) por cargo", objetivo: "Definir qué EPP necesita cada cargo según sus riesgos, con su certificación.", referencia: "Ley 16.744, art. 68; DS 594 (1999), art. 53; DS 18 (1982), certificación de EPP", registros: "Matriz firmada y registros de entrega de EPP." },
  "HP-05": { title: "Programa de inspecciones y observaciones planeadas", objetivo: "Programar inspecciones de lugares, equipos y herramientas, y observaciones de conducta, con sus responsables y frecuencia.", referencia: "DS 44 (2024); DS 594 (1999)", registros: "Listas de verificación completadas y seguimiento de las medidas correctivas.", porFaena: true },
  "HP-06": { title: "Programa anual de capacitación en prevención de riesgos", objetivo: "Planificar las capacitaciones del año según los riesgos de cada cargo.", referencia: "Ley 16.744; DS 44 (2024), obligación de informar y capacitar", registros: "Programa firmado y registros de asistencia a cada capacitación." },
  "HP-07": { title: "Procedimiento de investigación de accidentes e incidentes", objetivo: "Establecer cómo se reporta, investiga y corrige cada accidente o incidente.", referencia: "Ley 16.744, art. 76; DS 101 (1968); Circulares SUSESO sobre accidentes graves y fatales", registros: "Reportes de incidente, informes de investigación y seguimiento de medidas." },
  "HP-08": { title: "Informe de investigación de accidente", objetivo: "Analizar un accidente o incidente concreto, sus causas y las medidas para que no se repita.", referencia: "Ley 16.744, art. 76; DS 101 (1968)", registros: "Informe firmado, declaraciones y plan de medidas correctivas.", porFaena: true },
  "HP-09": { title: "Informe de estadísticas de accidentabilidad y siniestralidad", objetivo: "Presentar las tasas de accidentabilidad, siniestralidad y frecuencia del período, con su análisis.", referencia: "Ley 16.744; DS 67 (1999); datos del organismo administrador", registros: "Certificado del organismo administrador que respalda las cifras.", porFaena: true },
  "HP-10": { title: "Registro de charlas de seguridad (charla diaria o de 5 minutos)", objetivo: "Dejar constancia de las charlas breves de seguridad antes de comenzar la jornada.", referencia: "Ley 16.744, art. 68; DS 44 (2024)", registros: "Registro con tema, fecha, relator y firma de los asistentes.", porFaena: true },
  "HP-11": { title: "Lista de verificación de equipos y herramientas", objetivo: "Verificar el estado de equipos, herramientas y vehículos antes de usarlos.", referencia: "DS 594 (1999); DS 44 (2024)", registros: "Listas de verificación firmadas y equipos fuera de servicio identificados.", porFaena: true },
  "HP-12": { title: "Informe de cumplimiento en seguridad y salud para homologación", objetivo: "Resumir, con firma del prevencionista, el estado de la documentación preventiva de la empresa para presentarlo a la mandante.", referencia: "Ley 16.744; Ley 20.123; DS 76 (2006)", registros: "Informe firmado con la lista de documentos vigentes.", porFaena: true },
  "HP-13": { title: "Reglamento Especial para Empresas Contratistas y Subcontratistas", objetivo: "Fijar las reglas de seguridad y salud que deben cumplir las contratistas y subcontratistas en la obra o faena.", referencia: "Ley 16.744, art. 66 bis; DS 76 (2006)", registros: "Reglamento firmado y constancia de entrega a cada contratista.", soloMandante: true },
  "HP-14": { title: "Sistema de Gestión de la Seguridad y Salud en el Trabajo de la faena", objetivo: "Organizar la gestión preventiva de toda la faena cuando la dotación total supera los 50 trabajadores.", referencia: "Ley 16.744, art. 66 bis; DS 76 (2006)", registros: "Documento del sistema, registro de contratistas y seguimiento.", soloMandante: true },
};
const homologacionItem = (code: string): DraftInput["item"] => {
  const h = HOMOLOGACION[code];
  return { originalText: h.title, explanatoryText: h.objetivo, expectedEvidence: h.registros, legalReference: h.referencia, requirement: { code } };
};

/** Código de los documentos a medida (el prevencionista escribe el nombre). */
export const A_MEDIDA = "AM";

/**
 * El profesional agrega a una solicitud un documento que no se propuso solo: del catálogo (DL-xx), de la lista de
 * homologación (HP-xx) o a medida (con el nombre que escriba). Así el equipo puede entregar cualquier documento que valide.
 */
export async function addDocument(ctx: AccessContext, requestId: string, code: string, customTitle = "") {
  await requireTeam(ctx);
  const r = isUuid(requestId)
    ? await db.serviceRequest.findUnique({ where: { id: requestId }, include: { organization: { include: { companyProfile: true } }, documents: { select: { code: true, title: true } } } })
    : null;
  if (!r) throw new AccessDenied();

  let item: DraftInput["item"];
  let requirementVersionId: string | null = null;
  if (GENERABLE[code]) {
    const v = (await listGenerable()).find((g) => g.code === code)?.version;
    if (!v) throw new ValidationError("Ese documento no está en el catálogo vigente.");
    item = { ...v, requirement: { code } };
    requirementVersionId = v.id;
  } else if (HOMOLOGACION[code]) {
    item = homologacionItem(code);
  } else if (code === A_MEDIDA) {
    const title = clip(customTitle, 200);
    if (title.length < 5) throw new ValidationError("Escribe el nombre del documento a medida.");
    item = { originalText: title, explanatoryText: null, expectedEvidence: null, legalReference: null, requirement: { code } };
  } else {
    throw new ValidationError("Elige un documento de la lista.");
  }
  const same = (t: string) => t.trim().toLowerCase() === item.originalText.trim().toLowerCase();
  if (r.documents.some((d) => (code === A_MEDIDA ? same(d.title) : d.code === code))) throw new ValidationError("Ese documento ya está en esta solicitud.");

  const content = buildDraft({ org: r.organization, need: r.need, answers: r.answers as RequestAnswers, item });
  const doc = await db.serviceDocument.create({
    data: {
      requestId,
      organizationId: r.organizationId,
      requirementVersionId,
      code,
      title: item.originalText,
      reviewerRole: "PREVENCIONISTA",
      templateVersion: TEMPLATE_VERSION,
      versions: { create: { version: 1, content, sha256: sha(content), createdById: ctx.userId } },
    },
  });
  // Una solicitud ya entregada vuelve a estar en curso: hay un documento nuevo por preparar.
  if (r.status === "ENTREGADA") await db.serviceRequest.update({ where: { id: requestId }, data: { status: "EN_ELABORACION" } });
  await audit({ action: "SERVICE_DOCUMENT_ADDED", actorUserId: ctx.userId, organizationId: r.organizationId, entityType: "service_document", entityId: doc.id, metadata: { code, title: item.originalText } });
  // El cliente sabe que hay un documento más en camino.
  await notifyOrganization({
    organizationId: r.organizationId,
    roles: ["ORG_ADMIN"],
    kind: "SOLICITUD",
    title: `Estamos preparando: ${item.originalText}`,
    href: `/solicitudes/${requestId}`,
  });
  return doc.id;
}

/** Cierra una solicitud sin documentos pendientes (por ejemplo, si la empresa ya tiene todo) con un mensaje al cliente. */
export async function closeRequest(ctx: AccessContext, requestId: string, text: string) {
  await requireTeam(ctx);
  const body = clip(text, 2000);
  if (body.length < 5) throw new ValidationError("Escribe al cliente por qué se cierra la solicitud.");
  const r = isUuid(requestId) ? await db.serviceRequest.findUnique({ where: { id: requestId }, include: { documents: { select: { status: true } } } }) : null;
  if (!r) throw new AccessDenied();
  if (r.status === "ENTREGADA") throw new ValidationError("La solicitud ya está cerrada.");
  const pending = r.documents.filter((d) => d.status !== "ENTREGADO").length;
  if (pending) throw new ValidationError(`Quedan ${pending} documentos sin entregar. Entrégalos antes de cerrar.`);
  await db.serviceMessage.create({ data: { requestId, authorId: ctx.userId, fromTeam: true, text: body } });
  await db.serviceRequest.update({ where: { id: requestId }, data: { status: "ENTREGADA" } });
  await audit({ action: "SERVICE_REQUEST_CLOSED", actorUserId: ctx.userId, organizationId: r.organizationId, entityType: "service_request", entityId: requestId });
  await notifyOrganization({
    organizationId: r.organizationId,
    roles: ["ORG_ADMIN"],
    kind: "SOLICITUD",
    title: "Tu solicitud está cerrada",
    body: body.slice(0, 140),
    href: `/solicitudes/${requestId}`,
  });
}

/**
 * Formatos que el profesional puede adjuntar: los de oficina habituales e imágenes.
 * Se reconoce por el contenido; el nombre solo distingue Word/Excel/PowerPoint antiguos, que comparten formato.
 */
const OFFICE = "application/vnd.openxmlformats-officedocument";
const SIGNED_TYPES = {
  pdf: { mime: "application/pdf", ext: "pdf", label: "PDF" },
  docx: { mime: `${OFFICE}.wordprocessingml.document`, ext: "docx", label: "Word" },
  xlsx: { mime: `${OFFICE}.spreadsheetml.sheet`, ext: "xlsx", label: "Excel" },
  pptx: { mime: `${OFFICE}.presentationml.presentation`, ext: "pptx", label: "PowerPoint" },
  doc: { mime: "application/msword", ext: "doc", label: "Word" },
  xls: { mime: "application/vnd.ms-excel", ext: "xls", label: "Excel" },
  ppt: { mime: "application/vnd.ms-powerpoint", ext: "ppt", label: "PowerPoint" },
  odt: { mime: "application/vnd.oasis.opendocument.text", ext: "odt", label: "documento" },
  ods: { mime: "application/vnd.oasis.opendocument.spreadsheet", ext: "ods", label: "planilla" },
  jpg: { mime: "image/jpeg", ext: "jpg", label: "imagen" },
  png: { mime: "image/png", ext: "png", label: "imagen" },
} as const;
export const SIGNED_ACCEPT = Object.values(SIGNED_TYPES).map((t) => `.${t.ext}`).join(",") + ",.jpeg";

export function detectSignedType(data: Buffer, fileName = "") {
  const head = (n: number, bytes: number[]) => data.subarray(0, n).equals(Buffer.from(bytes));
  if (data.subarray(0, 5).toString("latin1") === "%PDF-") return SIGNED_TYPES.pdf;
  if (head(3, [0xff, 0xd8, 0xff])) return SIGNED_TYPES.jpg;
  if (head(8, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return SIGNED_TYPES.png;
  // Office moderno y OpenDocument son ZIP; el índice nombra sus partes sin comprimir.
  if (head(4, [0x50, 0x4b, 0x03, 0x04])) {
    if (data.includes("word/document.xml")) return SIGNED_TYPES.docx;
    if (data.includes("xl/workbook.xml")) return SIGNED_TYPES.xlsx;
    if (data.includes("ppt/presentation.xml")) return SIGNED_TYPES.pptx;
    if (data.includes("application/vnd.oasis.opendocument.text")) return SIGNED_TYPES.odt;
    if (data.includes("application/vnd.oasis.opendocument.spreadsheet")) return SIGNED_TYPES.ods;
    return null;
  }
  // Office antiguo (.doc/.xls/.ppt) comparte el mismo contenedor; la extensión dice cuál es.
  if (head(8, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    const ext = fileName.toLowerCase().split(".").pop();
    return ext === "xls" ? SIGNED_TYPES.xls : ext === "ppt" ? SIGNED_TYPES.ppt : SIGNED_TYPES.doc;
  }
  return null;
}

export const fileKindLabel = (mime: string | null) => Object.values(SIGNED_TYPES).find((t) => t.mime === mime)?.label ?? "PDF";

async function requireReviewer(ctx: AccessContext, id: string) {
  const role = await requireTeam(ctx);
  const doc = isUuid(id) ? await db.serviceDocument.findUnique({ where: { id } }) : null;
  if (!doc) throw new AccessDenied();
  if (doc.reviewerRole !== role) throw new ValidationError(`Este documento lo firma un ${doc.reviewerRole === "ABOGADO" ? "abogado" : "prevencionista"}.`);
  return { role, doc };
}

/**
 * El profesional habilitado adjunta el documento final firmado por él (PDF, Word, Excel, PowerPoint o imagen).
 * Puede adjuntar las veces que quiera; el cliente recibe el último solo al «Entregar».
 */
export async function attachSignedFile(ctx: AccessContext, id: string, file: File | null) {
  const { doc } = await requireReviewer(ctx, id);
  if (!file || file.size === 0) throw new ValidationError("Elige el archivo firmado.");
  if (file.size > MAX_FILE_BYTES) throw new ValidationError("El archivo pesa más de 4 MB. Redúcelo (por ejemplo, guárdalo como PDF o achica las imágenes).");
  const data = Buffer.from(await file.arrayBuffer());
  const type = detectSignedType(data, file.name);
  if (!type) throw new ValidationError("Formato no aceptado. Adjunta un PDF, Word, Excel, PowerPoint o una imagen (JPG o PNG).");
  const storageKey = `servicio/${doc.organizationId}/${randomUUID()}.${type.ext}`;
  await getStorage().put(storageKey, data, type.mime);
  const last = await db.serviceDocumentFile.findFirst({ where: { documentId: id }, orderBy: { number: "desc" }, select: { number: true } });
  const number = (last?.number ?? 0) + 1;
  await db.serviceDocumentFile.create({
    data: {
      documentId: id,
      number,
      fileName: `${doc.code}-firmado-${number}.${type.ext}`,
      mimeType: type.mime,
      sizeBytes: data.length,
      storageKey,
      sha256: sha(data),
      uploadedById: ctx.userId,
    },
  });
  await audit({ action: "SERVICE_SIGNED_FILE_ATTACHED", actorUserId: ctx.userId, organizationId: doc.organizationId, entityType: "service_document", entityId: id, metadata: { number, sha256: sha(data), type: type.label } });
  return number;
}

/**
 * Entrega al cliente el último documento firmado adjunto. Solo el profesional del rol que corresponde.
 * Si ya estaba entregado, el cliente pasa a descargar la versión nueva; las anteriores quedan en el historial.
 */
export async function approveDocument(ctx: AccessContext, id: string, now = new Date()) {
  const { role, doc } = await requireReviewer(ctx, id);
  const file = await db.serviceDocumentFile.findFirst({ where: { documentId: id }, orderBy: { number: "desc" } });
  if (!file) throw new ValidationError("Adjunta primero el documento final.");
  if (file.number === doc.deliveredFileNumber) throw new ValidationError("Ese archivo ya está entregado. Para cambiarlo, adjunta uno nuevo.");
  const updated = await db.serviceDocument.updateMany({
    where: { id, deliveredFileNumber: doc.deliveredFileNumber },
    data: {
      status: "ENTREGADO",
      approvedById: ctx.userId,
      approvedVersion: doc.currentVersion,
      approvedAt: now,
      storageKey: file.storageKey,
      sha256: file.sha256,
      fileName: file.fileName,
      mimeType: file.mimeType,
      deliveredFileNumber: file.number,
    },
  });
  if (updated.count !== 1) throw new ValidationError("El documento cambió mientras lo entregabas. Revísalo de nuevo.");

  const pending = await db.serviceDocument.count({ where: { requestId: doc.requestId, status: { not: "ENTREGADO" } } });
  if (pending === 0) await db.serviceRequest.update({ where: { id: doc.requestId }, data: { status: "ENTREGADA" } });
  await audit({
    action: "SERVICE_DOCUMENT_APPROVED",
    actorUserId: ctx.userId,
    organizationId: doc.organizationId,
    entityType: "service_document",
    entityId: id,
    metadata: { role, fileNumber: file.number, fileSha256: file.sha256, draftVersion: doc.currentVersion, template: doc.templateVersion },
  });
  const first = doc.deliveredFileNumber === null;
  await notifyOrganization({
    organizationId: doc.organizationId,
    roles: ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL", "EVALUADOR", "LECTOR"],
    kind: "SOLICITUD",
    title: first ? "Tu documento está listo" : "Tu documento fue actualizado",
    body: `${doc.title}: firmado por un profesional y disponible para descargar.`,
    href: "/documentos",
  });
}

/** Descarga del documento entregado: cliente de esa empresa o profesional del equipo. Verifica la huella. */
export async function readDelivered(ctx: AccessContext, id: string, ip: string | null) {
  if (!isUuid(id)) return null;
  const doc = await db.serviceDocument.findUnique({ where: { id } });
  if (!doc || doc.status !== "ENTREGADO" || !doc.storageKey) return null;
  return readStored(ctx, doc, doc.storageKey, doc.sha256!, ip, {
    fileName: doc.fileName ?? `${doc.code}-v${doc.approvedVersion}.pdf`,
    mimeType: doc.mimeType ?? "application/pdf",
  });
}

/** El equipo descarga cualquier archivo firmado adjunto (también los no entregados), para revisarlo. */
export async function readSignedFile(ctx: AccessContext, fileId: string, ip: string | null) {
  await requireTeam(ctx);
  if (!isUuid(fileId)) return null;
  const f = await db.serviceDocumentFile.findUnique({ where: { id: fileId }, include: { document: true } });
  if (!f) return null;
  return readStored(ctx, f.document, f.storageKey, f.sha256, ip, f);
}

async function readStored(
  ctx: AccessContext,
  doc: { id: string; organizationId: string },
  storageKey: string,
  sha256: string,
  ip: string | null,
  meta: { fileName: string; mimeType: string },
) {
  const isClient = ctx.memberships.some((m) => m.organizationId === doc.organizationId);
  if (!isClient && !(await professionalRoleOf(ctx.userId))) return null;
  const data = await getStorage().get(storageKey);
  if (sha(data) !== sha256) {
    await audit({ action: "SERVICE_DOCUMENT_INTEGRITY_FAILED", actorUserId: ctx.userId, entityType: "service_document", entityId: doc.id, ip });
    throw new Error("El archivo almacenado no coincide con su huella de integridad.");
  }
  await audit({ action: "SERVICE_DOCUMENT_DOWNLOADED", actorUserId: ctx.userId, organizationId: doc.organizationId, entityType: "service_document", entityId: doc.id, ip });
  return { data, fileName: meta.fileName, mimeType: meta.mimeType };
}

// ---------- Borrador ----------

type DraftInput = {
  org: {
    legalName: string;
    rut: string;
    kind: string;
    isSubcontractor: boolean;
    companyProfile: {
      economicActivity: string | null;
      dotacion: number | null;
      mutual?: string | null;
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
};

const fill = (v: string | number | null | undefined, what: string) => (v === null || v === undefined || v === "" ? `${MISSING}: ${what}]` : String(v));

const antecedentes = (need: string, answers: RequestAnswers) => [
  "",
  "ANTECEDENTES ENTREGADOS POR EL CLIENTE",
  `Necesidad: ${need}`,
  ...(answers.motivos?.length ? [`Para qué lo necesita: ${answers.motivos.map((m) => MOTIVOS[m]).join("; ")}`] : []),
  ...(answers.inicio ? [`Inicio estimado: ${answers.inicio}`] : []),
  ...(answers.trabajadores ? [`Trabajadores en la faena: ${answers.trabajadores}`] : []),
  ...(answers.tareasCriticas ? [`Tareas críticas declaradas: ${answers.tareasCriticas}`] : []),
];

/** Borrador a partir de los datos del cliente y la plantilla según la ley chilena; lo que falta queda marcado. */
export function buildDraft({ org, need, answers, item }: DraftInput) {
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
    mutual: p?.mutual ?? null,
  });
  if (fromTemplate) return [fromTemplate, ...antecedentes(need, answers)].join("\n");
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
    "",
    "3. ALCANCE Y RESPONSABLES",
    `${MISSING}: a quién aplica, cargos responsables y su función]`,
    "",
    "4. DESARROLLO",
    `${MISSING}: contenido del documento elaborado por el profesional según los antecedentes del cliente]`,
    "",
    "5. REGISTROS Y RESPALDO",
    item.expectedEvidence || fill(null, "registros que deben quedar como respaldo"),
    ...antecedentes(need, answers),
    ...(answers.comentarios ? [`Comentarios del cliente: ${answers.comentarios}`] : []),
  ].join("\n");
}

const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
