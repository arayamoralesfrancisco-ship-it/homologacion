import "server-only";
import { db } from "../db";
import { audit } from "../audit";
import { AccessDenied, type AccessContext } from "../access";
import { ValidationError } from "../workers";
import { canViewItem } from "../evidence";
import { getStorage } from "../storage";
import { getExtractor, type ExtractedField } from "./extractor";

/**
 * Ayuda de IA sobre documentos.
 * - Solo si está configurada (AI_PROVIDER) y la empresa dueña del documento la autorizó.
 * - Solo sugiere fechas y datos; no crea revisiones ni decisiones.
 * - Una persona de la empresa dueña confirma o descarta. Confirmar solo completa fechas que estaban vacías.
 * - Cada sugerencia guarda proveedor, modelo, versión, resultado, confianza y quién la confirmó.
 */

const WRITERS = ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL"];

export function aiAvailable() {
  return getExtractor() !== null;
}

export async function setAiAssist(ctx: AccessContext, organizationId: string, enabled: boolean) {
  if (!ctx.memberships.some((m) => m.organizationId === organizationId && m.role === "ORG_ADMIN")) throw new AccessDenied();
  await db.organization.update({ where: { id: organizationId }, data: { aiAssistEnabled: enabled } });
  await audit({ action: enabled ? "AI_ASSIST_ENABLED" : "AI_ASSIST_DISABLED", actorUserId: ctx.userId, organizationId, entityType: "organization", entityId: organizationId });
}

export async function requestSuggestion(ctx: AccessContext, versionId: string) {
  const extractor = getExtractor();
  if (!extractor) throw new ValidationError("La ayuda de IA no está activada en esta instalación.");
  const v = await db.evidenceVersion.findUnique({ where: { id: versionId }, include: { document: { include: { organization: true } } } });
  if (!v || v.status !== "VIGENTE") throw new AccessDenied();
  const m = ctx.memberships.find((x) => x.organizationId === v.document.organizationId);
  if (!m || !WRITERS.includes(m.role)) throw new AccessDenied("Solo la empresa dueña del documento puede pedir sugerencias.");
  if (!v.document.organization.aiAssistEnabled) throw new ValidationError("Tu empresa no ha autorizado la ayuda de IA. El administrador puede activarla en «Mi empresa».");
  if (!(await canViewItem(ctx, v.document.checklistItemId))) throw new AccessDenied();

  const data = await getStorage().get(v.storageKey);
  const result = await extractor.extract(data, v.mimeType);
  const s = await db.aiSuggestion.create({
    data: {
      versionId: v.id,
      provider: extractor.provider,
      model: extractor.model,
      modelVersion: extractor.modelVersion,
      promptVersion: extractor.promptVersion,
      fields: result.fields,
      missingFields: result.missing,
      requestedById: ctx.userId,
    },
  });
  await audit({
    action: "AI_SUGGESTION_CREATED",
    actorUserId: ctx.userId,
    organizationId: v.document.organizationId,
    entityType: "ai_suggestion",
    entityId: s.id,
    metadata: { versionId: v.id, provider: extractor.provider, model: extractor.model, fields: result.fields.map((f) => ({ field: f.field, confidence: f.confidence })), missing: result.missing },
  });
  return s;
}

export async function decideSuggestion(ctx: AccessContext, suggestionId: string, accept: boolean) {
  const s = await db.aiSuggestion.findUnique({ where: { id: suggestionId }, include: { version: { include: { document: true } } } });
  if (!s) throw new AccessDenied();
  const m = ctx.memberships.find((x) => x.organizationId === s.version.document.organizationId);
  if (!m || !WRITERS.includes(m.role)) throw new AccessDenied();
  if (s.status !== "SUGERIDA") throw new ValidationError("Esta sugerencia ya fue revisada.");
  const fields = s.fields as ExtractedField[];
  const changes: Record<string, { before: string | null; after: string }> = {};
  if (accept) {
    for (const key of ["issuedAt", "expiresAt"] as const) {
      const f = fields.find((x) => x.field === key);
      if (f && !s.version[key]) changes[key] = { before: null, after: f.value };
    }
    const issued = changes.issuedAt?.after ?? s.version.issuedAt?.toISOString().slice(0, 10);
    const expires = changes.expiresAt?.after ?? s.version.expiresAt?.toISOString().slice(0, 10);
    if (issued && expires && expires < issued) throw new ValidationError("La fecha de vencimiento sugerida es anterior a la de emisión; descártala.");
  }
  await db.$transaction([
    ...(Object.keys(changes).length
      ? [db.evidenceVersion.update({ where: { id: s.versionId }, data: Object.fromEntries(Object.entries(changes).map(([k, c]) => [k, new Date(`${c.after}T00:00:00Z`)])) })]
      : []),
    db.aiSuggestion.update({ where: { id: s.id }, data: { status: accept ? "CONFIRMADA" : "DESCARTADA", reviewedById: ctx.userId, reviewedAt: new Date() } }),
    db.auditLog.create({
      data: {
        action: accept ? "AI_SUGGESTION_CONFIRMED" : "AI_SUGGESTION_DISCARDED",
        actorUserId: ctx.userId,
        organizationId: s.version.document.organizationId,
        entityType: "ai_suggestion",
        entityId: s.id,
        metadata: { versionId: s.versionId, changes },
      },
    }),
  ]);
  return { applied: Object.keys(changes) };
}

export function latestSuggestions(versionIds: string[]) {
  if (!versionIds.length) return Promise.resolve([]);
  return db.aiSuggestion.findMany({ where: { versionId: { in: versionIds } }, orderBy: { createdAt: "desc" } });
}
