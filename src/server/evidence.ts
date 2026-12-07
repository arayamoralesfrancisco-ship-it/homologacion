import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext } from "./access";
import { getStorage } from "./storage";
import { ValidationError, effectiveApplicability } from "./workers";
import { notifyOrganization, ROLES } from "./notifications";
import { safeNotify } from "./review";

/** Límite por archivo. Vercel acepta como máximo ~4,5 MB por solicitud. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export const ACCEPTED = [
  { mime: "application/pdf", ext: "pdf", label: "PDF", magic: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { mime: "image/jpeg", ext: "jpg", label: "JPG", magic: [0xff, 0xd8, 0xff] },
  { mime: "image/png", ext: "png", label: "PNG", magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
] as const;

export const ACCEPT_ATTR = ACCEPTED.map((a) => `.${a.ext},${a.mime}`).join(",");

/** Reconoce el tipo REAL por los primeros bytes; no confía en el nombre ni en lo que dice el navegador. */
export function detectType(data: Buffer) {
  return ACCEPTED.find((a) => a.magic.every((b, i) => data[i] === b)) ?? null;
}

export function safeFileName(name: string, ext: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .replace(/\.[^.]*$/, "")
    .trim()
    .slice(0, 80);
  return `${base || "documento"}.${ext}`;
}

const WRITE_ROLES = ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL"];

async function loadItem(itemId: string) {
  return db.checklistItem.findUnique({
    where: { id: itemId },
    include: { checklist: { include: { assignment: { include: { contract: true } } } } },
  });
}

/** ¿Puede esta persona VER el ítem (y sus documentos)? */
export async function canViewItem(ctx: AccessContext, itemId: string) {
  const item = await loadItem(itemId);
  if (!item) return null;
  const cl = item.checklist;
  const mine = ctx.memberships.some((m) => m.organizationId === cl.organizationId);
  if (mine) return item;
  const mandanteIds = ctx.memberships.filter((m) => m.kind === "MANDANTE").map((m) => m.organizationId);
  if (cl.kind === "INGRESO_TRABAJADOR" && cl.assignment && mandanteIds.includes(cl.assignment.contract.mandanteId)) return item;
  if (cl.kind === "LIBRO_EMPRESA") {
    const shared = await db.contractorRelationship.count({
      where: { contratistaId: cl.organizationId, mandanteId: { in: mandanteIds }, sharesCompanyBook: true, status: "ACTIVA" },
    });
    if (shared > 0) return item;
  }
  return null;
}

export type UploadInput = { itemId: string; file: File; expiresAt?: Date | null; issuedAt?: Date | null; note?: string | null };

export async function uploadEvidence(ctx: AccessContext, input: UploadInput) {
  const item = await loadItem(input.itemId);
  if (!item) throw new AccessDenied();
  const orgId = item.checklist.organizationId;
  const m = ctx.memberships.find((x) => x.organizationId === orgId);
  if (!m || !WRITE_ROLES.includes(m.role)) throw new AccessDenied("Solo tu empresa puede cargar este documento.");
  if (effectiveApplicability(item) === "NO_APLICA") throw new ValidationError("Este requisito no corresponde; no necesita documento.");

  if (!input.file || input.file.size === 0) throw new ValidationError("Elige un archivo.");
  if (input.file.size > MAX_FILE_BYTES) throw new ValidationError("El archivo pesa más de 4 MB. Reduce su tamaño o escanéalo en menor resolución.");
  const data = Buffer.from(await input.file.arrayBuffer());
  const type = detectType(data);
  if (!type) throw new ValidationError("Formato no aceptado. Sube un PDF, JPG o PNG.");
  if (input.expiresAt && input.issuedAt && input.expiresAt < input.issuedAt) {
    throw new ValidationError("La fecha de vencimiento no puede ser anterior a la de emisión.");
  }

  const sha256 = createHash("sha256").update(data).digest("hex");
  const storageKey = `${orgId}/${randomUUID()}.${type.ext}`;
  await getStorage().put(storageKey, data, type.mime);

  const result = await db.$transaction(async (tx) => {
    const doc =
      (await tx.evidenceDocument.findUnique({ where: { checklistItemId: item.id } })) ??
      (await tx.evidenceDocument.create({ data: { organizationId: orgId, checklistItemId: item.id, createdById: ctx.userId } }));
    const last = await tx.evidenceVersion.findFirst({ where: { documentId: doc.id }, orderBy: { version: "desc" } });
    await tx.evidenceVersion.updateMany({ where: { documentId: doc.id, status: "VIGENTE" }, data: { status: "REEMPLAZADA" } });
    const version = await tx.evidenceVersion.create({
      data: {
        documentId: doc.id,
        version: (last?.version ?? 0) + 1,
        storageKey,
        fileName: safeFileName(input.file.name, type.ext),
        mimeType: type.mime,
        sizeBytes: data.length,
        sha256,
        issuedAt: input.issuedAt ?? null,
        expiresAt: input.expiresAt ?? null,
        note: input.note?.trim() || null,
        uploadedById: ctx.userId,
      },
    });
    await tx.auditLog.create({
      data: {
        action: "EVIDENCE_UPLOADED",
        actorUserId: ctx.userId,
        organizationId: orgId,
        entityType: "evidence_version",
        entityId: version.id,
        metadata: { itemId: item.id, version: version.version, sha256, sizeBytes: data.length, mimeType: type.mime },
      },
    });
    return version;
  });
  // Avisar a quien debe revisarlo.
  const cl = item.checklist;
  const mandantes = cl.assignment
    ? [cl.assignment.contract.mandanteId]
    : (
        await db.contractorRelationship.findMany({
          where: { contratistaId: orgId, sharesCompanyBook: true, status: "ACTIVA" },
          select: { mandanteId: true },
        })
      ).map((r) => r.mandanteId);
  const orgName = m.legalName;
  for (const mandanteId of mandantes) {
    await safeNotify(() =>
      notifyOrganization({
        organizationId: mandanteId,
        roles: ROLES.REVIEWERS,
        kind: "DOCUMENTO_POR_REVISAR",
        title: `${orgName} cargó un documento para revisar`,
        href: cl.assignmentId ? `/asignaciones/${cl.assignmentId}` : `/mi-empresa/documentos?org=${orgId}`,
        dedupKey: `revisar:${result.id}:${mandanteId}`,
      }),
    );
  }
  return result;
}

/** Retira una versión cargada por error (no la borra: queda en el historial). */
export async function retireEvidence(ctx: AccessContext, versionId: string, reason: string) {
  const v = await db.evidenceVersion.findUnique({ where: { id: versionId }, include: { document: true } });
  if (!v) throw new AccessDenied();
  const m = ctx.memberships.find((x) => x.organizationId === v.document.organizationId);
  if (!m || !WRITE_ROLES.includes(m.role)) throw new AccessDenied();
  if (reason.trim().length < 5) throw new ValidationError("Indica el motivo.");
  await db.$transaction([
    db.evidenceVersion.update({
      where: { id: v.id },
      data: { status: "RETIRADA", retiredAt: new Date(), retiredById: ctx.userId, retireReason: reason.trim() },
    }),
    db.auditLog.create({
      data: { action: "EVIDENCE_RETIRED", actorUserId: ctx.userId, organizationId: v.document.organizationId, entityType: "evidence_version", entityId: v.id, metadata: { reason: reason.trim() } },
    }),
  ]);
}

/** Entrega el archivo solo si la persona puede ver el ítem. Cada descarga queda auditada. */
export async function readEvidence(ctx: AccessContext, versionId: string, ip: string | null) {
  if (!/^[0-9a-f-]{36}$/i.test(versionId)) return null;
  const v = await db.evidenceVersion.findUnique({ where: { id: versionId }, include: { document: true } });
  if (!v || v.status === "RETIRADA") return null;
  const item = await canViewItem(ctx, v.document.checklistItemId);
  if (!item) return null;
  const data = await getStorage().get(v.storageKey);
  if (createHash("sha256").update(data).digest("hex") !== v.sha256) {
    await audit({ action: "EVIDENCE_INTEGRITY_FAILED", actorUserId: ctx.userId, entityType: "evidence_version", entityId: v.id, ip });
    throw new Error("El archivo almacenado no coincide con su huella de integridad.");
  }
  await audit({
    action: "EVIDENCE_DOWNLOADED",
    actorUserId: ctx.userId,
    organizationId: v.document.organizationId,
    entityType: "evidence_version",
    entityId: v.id,
    ip,
  });
  return { data, fileName: v.fileName, mimeType: v.mimeType };
}

/** Autorización de la contratista para que una mandante vea su libro de documentos legales. */
export async function setCompanyBookSharing(ctx: AccessContext, relationshipId: string, share: boolean) {
  const rel = await db.contractorRelationship.findUnique({ where: { id: relationshipId } });
  if (!rel) throw new AccessDenied();
  const m = ctx.memberships.find((x) => x.organizationId === rel.contratistaId);
  if (!m || m.role !== "ORG_ADMIN") throw new AccessDenied();
  await db.contractorRelationship.update({
    where: { id: rel.id },
    data: { sharesCompanyBook: share, sharesCompanyBookAt: share ? new Date() : null },
  });
  await audit({
    action: share ? "COMPANY_BOOK_SHARED" : "COMPANY_BOOK_UNSHARED",
    actorUserId: ctx.userId,
    organizationId: rel.contratistaId,
    entityType: "contractor_relationship",
    entityId: rel.id,
    metadata: { mandanteId: rel.mandanteId },
  });
}

// ---------- Reutilizar un documento del mismo trabajador en otra asignación ----------

/** Documentos vigentes del mismo trabajador y del mismo requisito en sus OTRAS asignaciones (solo para su empresa). */
export async function listReuseCandidates(ctx: AccessContext, assignmentId: string) {
  const a = await db.workerAssignment.findUnique({
    where: { id: assignmentId },
    select: { workerId: true, worker: { select: { employerId: true } }, checklists: { take: 1, select: { items: { select: { id: true, requirementVersion: { select: { requirementId: true } } } } } } },
  });
  const m = a && ctx.memberships.find((x) => x.organizationId === a.worker.employerId);
  const checklist = a?.checklists[0];
  if (!checklist || !m || !WRITE_ROLES.includes(m.role)) return {};
  const today = new Date();
  const versions = await db.evidenceVersion.findMany({
    where: {
      status: "VIGENTE",
      OR: [{ expiresAt: null }, { expiresAt: { gte: today } }],
      document: { checklistItem: { checklist: { assignment: { workerId: a.workerId, id: { not: assignmentId } } } } },
    },
    select: {
      id: true, fileName: true, expiresAt: true,
      document: { select: { checklistItem: { select: { requirementVersion: { select: { requirementId: true } }, checklist: { select: { assignment: { select: { contract: { select: { code: true } } } } } } } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  const out: Record<string, { versionId: string; fileName: string; expiresAt: Date | null; contractCode: string }[]> = {};
  for (const i of checklist.items) {
    const c = versions.filter((v) => v.document.checklistItem.requirementVersion.requirementId === i.requirementVersion.requirementId);
    if (c.length) {
      out[i.id] = c.map((v) => ({ versionId: v.id, fileName: v.fileName, expiresAt: v.expiresAt, contractCode: v.document.checklistItem.checklist.assignment!.contract.code }));
    }
  }
  return out;
}

/** La contratista autoriza usar en esta asignación un documento ya cargado en otra del mismo trabajador. Se copia (con su huella verificada) y la mandante lo revisa de nuevo. */
export async function reuseEvidence(ctx: AccessContext, input: { itemId: string; sourceVersionId: string }) {
  const [target, src] = await Promise.all([
    loadItem(input.itemId),
    db.evidenceVersion.findUnique({
      where: { id: input.sourceVersionId },
      include: { document: { include: { checklistItem: { include: { requirementVersion: true, checklist: { include: { assignment: { include: { contract: true } } } } } } } } },
    }),
  ]);
  if (!target || !src) throw new AccessDenied();
  const m = ctx.memberships.find((x) => x.organizationId === target.checklist.organizationId);
  if (!m || !WRITE_ROLES.includes(m.role)) throw new AccessDenied();
  const srcItem = src.document.checklistItem;
  const targetReq = await db.requirementVersion.findUnique({ where: { id: target.requirementVersionId }, select: { requirementId: true } });
  if (
    src.document.organizationId !== target.checklist.organizationId ||
    !target.checklist.assignment ||
    srcItem.checklist.assignment?.workerId !== target.checklist.assignment.workerId ||
    srcItem.id === target.id ||
    srcItem.requirementVersion.requirementId !== targetReq?.requirementId
  ) {
    throw new AccessDenied();
  }
  if (src.status !== "VIGENTE") throw new ValidationError("Ese documento fue reemplazado o retirado.");
  if (src.expiresAt && src.expiresAt < new Date()) throw new ValidationError("Ese documento está vencido; carga uno vigente.");
  const data = await getStorage().get(src.storageKey);
  if (createHash("sha256").update(data).digest("hex") !== src.sha256) throw new ValidationError("No se pudo verificar la integridad del documento original.");
  const version = await uploadEvidence(ctx, {
    itemId: target.id,
    file: new File([new Uint8Array(data)], src.fileName, { type: src.mimeType }),
    issuedAt: src.issuedAt,
    expiresAt: src.expiresAt,
    note: `Reutilizado de la asignación al contrato ${srcItem.checklist.assignment!.contract.code}`,
  });
  await audit({
    action: "EVIDENCE_REUSED",
    actorUserId: ctx.userId,
    organizationId: target.checklist.organizationId,
    entityType: "evidence_version",
    entityId: version.id,
    metadata: { sourceVersionId: src.id, sha256: src.sha256 },
  });
  return version;
}
