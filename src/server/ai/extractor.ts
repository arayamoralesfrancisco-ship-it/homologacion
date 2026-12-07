/**
 * Proveedores de extracción de datos de documentos. Solo SUGIEREN; nunca aprueban ni rechazan.
 *
 * - "demo": reglas simples sin IA ni servicios externos. Busca fechas y RUT en el texto legible del archivo.
 * - Un proveedor externo (por ejemplo Gemini) se conecta implementando esta misma interfaz. NO está conectado:
 *   requiere autorización del dueño (enviar documentos con datos personales a un tercero),
 *   una clave de API y verificar la documentación oficial vigente.
 */

export type Confidence = "alta" | "media" | "baja";
export type ExtractedField = { field: "issuedAt" | "expiresAt" | "rut"; label: string; value: string; confidence: Confidence; source: string };
export type Extraction = { fields: ExtractedField[]; missing: string[] };

export interface DocumentExtractor {
  provider: string;
  model: string;
  modelVersion: string;
  promptVersion: string;
  extract(data: Buffer, mimeType: string): Promise<Extraction>;
}

const LABELS = { issuedAt: "Fecha de emisión", expiresAt: "Fecha de vencimiento", rut: "RUT" } as const;

function toIso(d: number, m: number, y: number) {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCDate() === d ? date.toISOString().slice(0, 10) : null;
}

/** Proveedor de demostración: transparente y determinista. */
export const demoExtractor: DocumentExtractor = {
  provider: "demo",
  model: "reglas-demo",
  modelVersion: "1",
  promptVersion: "1",
  async extract(data, mimeType) {
    const fields: ExtractedField[] = [];
    // Solo texto visible sin comprimir (PDF simples). Las imágenes requieren un proveedor real.
    const text = mimeType === "application/pdf" ? data.toString("latin1").replace(/\s+/g, " ") : "";
    const dateRe = /(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})|(\d{4})-(\d{2})-(\d{2})/g;
    const found: { iso: string; index: number }[] = [];
    for (const m of text.matchAll(dateRe)) {
      const iso = m[1] ? toIso(+m[1], +m[2], +m[3]) : toIso(+m[6], +m[5], +m[4]);
      if (iso) found.push({ iso, index: m.index ?? 0 });
    }
    const near = (words: RegExp) =>
      found.find((f) => words.test(text.slice(Math.max(0, f.index - 40), f.index).toLowerCase()));
    const exp = near(/venc|válid|valid|vigen|hasta/);
    const iss = near(/emisi|emitid|fecha|otorg|desde/);
    if (exp) fields.push({ field: "expiresAt", label: LABELS.expiresAt, value: exp.iso, confidence: "media", source: `Texto cercano a «${text.slice(Math.max(0, exp.index - 25), exp.index).trim()}»` });
    if (iss && iss !== exp) fields.push({ field: "issuedAt", label: LABELS.issuedAt, value: iss.iso, confidence: "baja", source: `Texto cercano a «${text.slice(Math.max(0, iss.index - 25), iss.index).trim()}»` });
    const rut = text.match(/\b(\d{1,2}\.?\d{3}\.?\d{3}-[\dkK])\b/);
    if (rut) fields.push({ field: "rut", label: LABELS.rut, value: rut[1], confidence: "media", source: "Patrón de RUT en el texto" });
    const missing = (Object.keys(LABELS) as (keyof typeof LABELS)[]).filter((k) => !fields.some((f) => f.field === k)).map((k) => LABELS[k]);
    return { fields, missing };
  },
};

/** Proveedor configurado con AI_PROVIDER. Sin configurar = ayuda de IA desactivada. */
export function getExtractor(): DocumentExtractor | null {
  const p = process.env.AI_PROVIDER;
  if (p === "demo") return demoExtractor;
  return null;
}
