import "server-only";
import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { db } from "../db";
import type { Prisma } from "@/generated/prisma/client";
import type { Rule } from "./engine";
import { CHECKLIST_INGRESO_RULES, DOCUMENTOS_LEGALES_RULES, LINKS_V1, PARAMETERS_V1, type RuleSpec } from "./rules-v1";

/**
 * Importa el Excel del checklist legal al catálogo, SIN alterar textos.
 * - Mismo archivo (misma huella) → no hace nada.
 * - Primera importación → versiones APROBADAS (mapeo aprobado por el dueño, diseño 03).
 * - Importaciones posteriores con cambios → versiones BORRADOR que alguien debe aprobar.
 * Nunca borra requisitos ni versiones.
 */

export const SHEET_CI = "Checklist ingreso";
export const SHEET_DL = "Documentos legales";
export const SHEET_NOTES = "Notas y fuentes";

const EXPECTED_HEADERS: Record<string, string[]> = {
  [SHEET_CI]: ["N°", "Área", "Requisito / verificación", "Respaldo esperado", "Base legal / referencia", "Responsable", "Estado", "Fecha revisión", "Observaciones"],
  [SHEET_DL]: ["N°", "Documento / registro", "¿Aplica?", "Estado", "Fecha emisión", "Última actualización", "Responsable / custodio", "Observaciones / ubicación"],
};

export type RawRow = { sheet: string; row: number; cells: Record<string, string> };

export type ParsedRequirement = {
  code: string;
  sheet: string;
  row: number;
  category: string;
  originalText: string;
  expectedEvidence: string | null;
  legalReference: string | null;
  originalApplicabilityText: string | null;
  originalRow: Record<string, string>;
};

export type ParsedWorkbook = {
  sha256: string;
  rawRows: RawRow[];
  checklist: ParsedRequirement[];
  documents: ParsedRequirement[];
  sources: { title: string; url: string; row: number }[];
  notes: { label: string; text: string; row: number }[];
  consultedAt: Date | null;
  statusVocabulary: Record<string, string[]>;
};

export class ImportError extends Error {}

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && "richText" in v) return v.richText.map((t) => t.text).join("");
  if (typeof v === "object" && "text" in v) return String(v.text);
  if (typeof v === "object" && "result" in v) return String(v.result ?? "");
  return String(v);
}

function rowCells(row: ExcelJS.Row): Record<string, string> {
  const cells: Record<string, string> = {};
  row.eachCell({ includeEmpty: false }, (cell) => {
    const text = cellText(cell);
    if (text !== "") cells[cell.address.replace(/\d+$/, "")] = text;
  });
  return cells;
}

function sheetOrFail(wb: ExcelJS.Workbook, name: string) {
  const ws = wb.getWorksheet(name);
  if (!ws) throw new ImportError(`Falta la hoja «${name}» en el archivo.`);
  return ws;
}

function validationList(ws: ExcelJS.Worksheet): string[] {
  const models = (ws as unknown as { dataValidations?: { model?: Record<string, { formulae?: string[] }> } }).dataValidations?.model ?? {};
  for (const dv of Object.values(models)) {
    const f = dv.formulae?.[0];
    if (f) return f.replace(/^"|"$/g, "").split(",").map((s) => s.trim());
  }
  return [];
}

export async function parseWorkbook(buffer: Buffer): Promise<ParsedWorkbook> {
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);

  const rawRows: RawRow[] = [];
  wb.eachSheet((ws) => {
    ws.eachRow({ includeEmpty: false }, (row) => {
      const cells = rowCells(row);
      if (Object.keys(cells).length) rawRows.push({ sheet: ws.name, row: row.number, cells });
    });
  });

  for (const [sheetName, headers] of Object.entries(EXPECTED_HEADERS)) {
    const ws = sheetOrFail(wb, sheetName);
    const actual = headers.map((_, i) => cellText(ws.getRow(3).getCell(i + 1)).trim());
    if (actual.join("|") !== headers.join("|")) {
      throw new ImportError(`Los encabezados de «${sheetName}» cambiaron; revisa el archivo antes de importar.`);
    }
  }

  const dataRows = (sheetName: string) =>
    rawRows.filter((r) => r.sheet === sheetName && r.row >= 4 && /^\d+$/.test((r.cells.A ?? "").trim()));

  const checklist = dataRows(SHEET_CI).map<ParsedRequirement>((r) => ({
    code: `CI-${r.cells.A.trim().padStart(2, "0")}`,
    sheet: SHEET_CI,
    row: r.row,
    category: r.cells.B ?? "",
    originalText: r.cells.C ?? "",
    expectedEvidence: r.cells.D ?? null,
    legalReference: r.cells.E ?? null,
    originalApplicabilityText: null,
    originalRow: r.cells,
  }));

  const documents = dataRows(SHEET_DL).map<ParsedRequirement>((r) => ({
    code: `DL-${r.cells.A.trim().padStart(2, "0")}`,
    sheet: SHEET_DL,
    row: r.row,
    category: "Documentos legales y preventivos",
    originalText: r.cells.B ?? "",
    expectedEvidence: null,
    // En esta hoja la base legal está en «Observaciones / ubicación» y termina en « | ».
    legalReference: r.cells.H ? r.cells.H.replace(/\s*\|\s*$/, "").trim() || null : null,
    originalApplicabilityText: r.cells.C ?? null,
    originalRow: r.cells,
  }));

  const noteRows = rawRows.filter((r) => r.sheet === SHEET_NOTES && r.row >= 2);
  const sources = noteRows
    .filter((r) => r.cells.A === "Fuente oficial" && r.cells.C)
    .map((r) => ({ title: r.cells.B ?? r.cells.C, url: r.cells.C, row: r.row }));
  const notes = noteRows
    .filter((r) => r.cells.A !== "Fuente oficial")
    .map((r) => ({ label: r.cells.A ?? "", text: r.cells.B ?? "", row: r.row }));

  const vig = notes.find((n) => /vigencia/i.test(n.label))?.text.match(/(\d{2})-(\d{2})-(\d{4})/);
  const consultedAt = vig ? new Date(`${vig[3]}-${vig[2]}-${vig[1]}T00:00:00Z`) : null;

  return {
    sha256,
    rawRows,
    checklist,
    documents,
    sources,
    notes,
    consultedAt,
    statusVocabulary: {
      [SHEET_CI]: validationList(sheetOrFail(wb, SHEET_CI)),
      [SHEET_DL]: validationList(sheetOrFail(wb, SHEET_DL)),
    },
  };
}

const UNMAPPED: RuleSpec = {
  level: "TRABAJADOR",
  types: ["LEGAL"],
  rule: { tipo: "revision", motivo: "Requisito nuevo sin regla aprobada todavía." } satisfies Rule,
  explanation: "Requisito nuevo sin regla aprobada: requiere revisión.",
  needsProfessionalReview: true,
  reviewNote: "Apareció en una importación posterior; falta definir y aprobar su regla.",
};

const TEMPLATES = [
  { code: "CHECKLIST_INGRESO", name: "Checklist de ingreso de trabajador", level: "TRABAJADOR" as const, sheet: SHEET_CI, rules: CHECKLIST_INGRESO_RULES },
  { code: "LIBRO_DOCUMENTOS_LEGALES", name: "Libro de documentos legales y preventivos", level: "EMPRESA" as const, sheet: SHEET_DL, rules: DOCUMENTOS_LEGALES_RULES },
];

export type ImportSummary = {
  status: "importado" | "sin_cambios";
  importRunId: string;
  requirements: { created: number; newVersions: number; unchanged: number };
  counts: { checklist: number; documents: number; sources: number; notes: number };
  approval: "APROBADA" | "BORRADOR";
};

export async function importCatalog(buffer: Buffer, fileName: string, actorUserId: string | null = null): Promise<ImportSummary> {
  const parsed = await parseWorkbook(buffer);
  const counts = {
    checklist: parsed.checklist.length,
    documents: parsed.documents.length,
    sources: parsed.sources.length,
    notes: parsed.notes.length,
  };

  const previous = await db.importRun.findUnique({ where: { sha256: parsed.sha256 } });
  if (previous) {
    return { status: "sin_cambios", importRunId: previous.id, requirements: { created: 0, newVersions: 0, unchanged: counts.checklist + counts.documents }, counts, approval: "APROBADA" };
  }

  return db.$transaction(
    async (tx) => {
      const isFirstImport = (await tx.importRun.count()) === 0;
      const status = isFirstImport ? "APROBADA" : "BORRADOR";
      const stats = { created: 0, newVersions: 0, unchanged: 0 };

      const run = await tx.importRun.create({
        data: {
          fileName,
          sha256: parsed.sha256,
          actorUserId,
          rawRows: parsed.rawRows as unknown as Prisma.InputJsonValue,
          summary: { counts, approval: isFirstImport ? "Mapeo aprobado por el dueño el 2026-12-07 (docs/DISENO_03_CATALOGO.md)" : "Pendiente de aprobación" },
        },
      });

      for (const p of PARAMETERS_V1) {
        await tx.applicabilityParameter.upsert({ where: { key: p.key }, create: p, update: {} });
      }

      for (const s of parsed.sources) {
        await tx.requirementSource.upsert({
          where: { url: s.url },
          create: { title: s.title, url: s.url, consultedAt: parsed.consultedAt, importRunId: run.id, sourceSheet: SHEET_NOTES, sourceRow: s.row },
          update: { title: s.title, consultedAt: parsed.consultedAt, importRunId: run.id, sourceRow: s.row },
        });
      }
      for (const n of parsed.notes) {
        await tx.catalogNote.create({ data: { label: n.label, text: n.text, importRunId: run.id, sourceSheet: SHEET_NOTES, sourceRow: n.row } });
      }

      const all = [...parsed.checklist, ...parsed.documents];
      const versionIdByCode = new Map<string, string>();
      let changedAny = isFirstImport;

      for (const item of all) {
        const spec = (item.sheet === SHEET_CI ? CHECKLIST_INGRESO_RULES : DOCUMENTOS_LEGALES_RULES)[item.code] ?? UNMAPPED;
        let requirement = await tx.requirement.findFirst({ where: { code: item.code, ownerOrganizationId: null } });
        const content = {
          originalText: item.originalText,
          expectedEvidence: item.expectedEvidence,
          legalReference: item.legalReference,
          originalApplicabilityText: item.originalApplicabilityText,
        };

        if (!requirement) {
          requirement = await tx.requirement.create({
            data: { code: item.code, level: spec.level, types: spec.types, category: item.category, sourceSheet: item.sheet, sourceRow: item.row },
          });
          stats.created++;
        } else {
          const latest = await tx.requirementVersion.findFirst({ where: { requirementId: requirement.id }, orderBy: { version: "desc" } });
          const same =
            latest &&
            latest.originalText === content.originalText &&
            latest.expectedEvidence === content.expectedEvidence &&
            latest.legalReference === content.legalReference &&
            latest.originalApplicabilityText === content.originalApplicabilityText;
          if (same) {
            versionIdByCode.set(item.code, latest.id);
            stats.unchanged++;
            continue;
          }
          stats.newVersions++;
        }

        changedAny = true;
        const last = await tx.requirementVersion.findFirst({ where: { requirementId: requirement.id }, orderBy: { version: "desc" }, select: { version: true } });
        const version = await tx.requirementVersion.create({
          data: {
            requirementId: requirement.id,
            version: (last?.version ?? 0) + 1,
            status,
            ...content,
            originalRow: item.originalRow,
            rule: spec.rule as unknown as Prisma.InputJsonValue,
            ruleExplanation: spec.explanation,
            needsProfessionalReview: spec.needsProfessionalReview ?? false,
            reviewNote: spec.reviewNote ?? null,
            validFrom: parsed.consultedAt ?? new Date(),
            importRunId: run.id,
            createdByUserId: actorUserId,
          },
        });
        versionIdByCode.set(item.code, version.id);
      }

      if (changedAny) {
        for (const t of TEMPLATES) {
          const template = await tx.checklistTemplate.upsert({
            where: { code: t.code },
            create: { code: t.code, name: t.name, level: t.level, statusVocabulary: parsed.statusVocabulary[t.sheet] },
            update: { statusVocabulary: parsed.statusVocabulary[t.sheet] },
          });
          const last = await tx.templateVersion.findFirst({ where: { templateId: template.id }, orderBy: { version: "desc" }, select: { version: true } });
          const items = all.filter((i) => i.sheet === t.sheet);
          await tx.templateVersion.create({
            data: {
              templateId: template.id,
              version: (last?.version ?? 0) + 1,
              status,
              importRunId: run.id,
              items: { create: items.map((i, idx) => ({ requirementVersionId: versionIdByCode.get(i.code)!, position: idx + 1 })) },
            },
          });
        }
      }

      const codes = await tx.requirement.findMany({ where: { ownerOrganizationId: null }, select: { id: true, code: true } });
      const idByCode = new Map(codes.map((c) => [c.code, c.id]));
      await tx.requirementLink.createMany({
        data: LINKS_V1.filter(([a, b]) => idByCode.has(a) && idByCode.has(b)).map(([a, b]) => ({
          fromId: idByCode.get(a)!,
          toId: idByCode.get(b)!,
          kind: "RELACIONADO",
        })),
        skipDuplicates: true,
      });

      await tx.auditLog.create({
        data: { action: "CATALOG_IMPORTED", actorUserId, entityType: "import_run", entityId: run.id, metadata: { fileName, sha256: parsed.sha256, ...stats } },
      });

      return { status: "importado" as const, importRunId: run.id, requirements: stats, counts, approval: status };
    },
    { timeout: 60_000 },
  );
}
