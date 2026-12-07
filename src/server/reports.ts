import "server-only";
import ExcelJS from "exceljs";
import type { AccessContext } from "./access";
import { listAssignmentStates, listExpiring } from "./overview";
import { listHomologations } from "./review";
import { habilitationLabel, itemStatusLabel } from "@/components/labels";

/**
 * Informes descargables (Excel y CSV). Usan las mismas funciones de acceso que las pantallas:
 * nadie obtiene en un informe algo que no podría ver en la aplicación.
 */

export const REPORTS = {
  trabajadores: {
    title: "Habilitación de trabajadores",
    description: "Un renglón por trabajador y asignación: estado de habilitación y conteo de requisitos.",
  },
  detalle: {
    title: "Detalle de requisitos por trabajador",
    description: "Un renglón por requisito de cada asignación, con su estado actual.",
  },
  vencimientos: {
    title: "Documentos vencidos o por vencer",
    description: "Documentos vigentes vencidos o que vencen en los próximos 90 días.",
  },
  homologaciones: {
    title: "Homologación de empresas",
    description: "Estado de homologación de cada contratista ante cada mandante.",
  },
} as const;

export type ReportType = keyof typeof REPORTS;
export type Table = { columns: string[]; rows: (string | number | Date | null)[][] };

const fmt = (d: Date | null) => (d ? new Intl.DateTimeFormat("es-CL", { timeZone: "UTC" }).format(d) : "");

export async function buildReport(ctx: AccessContext, type: ReportType, filter: { contractId?: string } = {}): Promise<Table> {
  switch (type) {
    case "trabajadores": {
      const rows = await listAssignmentStates(ctx, filter);
      return {
        columns: ["Trabajador", "RUT", "Cargo", "Empleador", "Contrato", "Mandante", "Faena", "Habilitación", "Aprobados", "Exigibles", "Por confirmar", "Faltan", "En revisión", "Con observaciones o rechazados", "Vencidos"],
        rows: rows.map((a) => [
          `${a.worker.firstName} ${a.worker.lastName}`,
          a.worker.rut,
          a.worker.position,
          a.worker.employer.legalName,
          a.contract.code,
          a.contract.mandante.legalName,
          a.site?.name ?? "",
          habilitationLabel[a.habilitation],
          a.summary.APROBADO,
          a.summary.total - a.summary.NO_CORRESPONDE,
          a.summary.POR_CONFIRMAR,
          a.summary.FALTA,
          a.summary.EN_REVISION,
          a.summary.OBSERVADO + a.summary.RECHAZADO,
          a.summary.VENCIDO,
        ]),
      };
    }
    case "detalle": {
      const rows = await listAssignmentStates(ctx, filter);
      return {
        columns: ["Trabajador", "RUT", "Contrato", "Mandante", "Código", "Requisito", "Estado"],
        rows: rows.flatMap((a) =>
          a.items.map((i) => [`${a.worker.firstName} ${a.worker.lastName}`, a.worker.rut, a.contract.code, a.contract.mandante.legalName, i.code, i.text, itemStatusLabel[i.status]]),
        ),
      };
    }
    case "vencimientos": {
      const rows = await listExpiring(ctx, 90);
      return {
        columns: ["Empresa", "Trabajador", "RUT", "Contrato", "Código", "Documento", "Vence", "Estado"],
        rows: rows
          .filter((r) => !filter.contractId || r.contractId === filter.contractId)
          .map((r) => [r.company, r.worker ?? "(empresa)", r.workerRut ?? "", r.contract ?? "", r.code, r.text, fmt(r.expiresAt), r.expired ? "Vencido" : `Vence en ${r.daysLeft} días`]),
      };
    }
    case "homologaciones": {
      const rows = await listHomologations(ctx);
      return {
        columns: ["Contratista", "Mandante", "Comparte documentos legales", "Homologación", "Aprobados", "Exigibles", "Por confirmar"],
        rows: rows.map((h) => [
          h.contratista.legalName,
          h.mandante.legalName,
          h.sharesCompanyBook ? "Sí" : "No",
          habilitationLabel[h.state],
          h.summary.APROBADO,
          h.summary.total - h.summary.NO_CORRESPONDE,
          h.summary.POR_CONFIRMAR,
        ]),
      };
    }
  }
}

/** Evita que una celda se interprete como fórmula al abrirla en Excel (inyección CSV). */
export function safeCell(v: string | number | Date | null): string | number {
  if (v === null) return "";
  if (typeof v === "number") return v;
  const s = v instanceof Date ? fmt(v) : v;
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

export function toCsv(t: Table) {
  const esc = (v: string | number) => {
    const s = String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // Punto y coma y BOM: Excel en español (Chile) lo abre con columnas y tildes correctas.
  const lines = [t.columns, ...t.rows.map((r) => r.map(safeCell))].map((r) => r.map(esc).join(";"));
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export async function toXlsx(t: Table, title: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Homologación";
  const ws = wb.addWorksheet(title.slice(0, 31));
  ws.addRow(t.columns).font = { bold: true };
  for (const r of t.rows) ws.addRow(r.map(safeCell));
  ws.columns.forEach((c, i) => {
    const max = Math.max(t.columns[i].length, ...t.rows.slice(0, 200).map((r) => String(r[i] ?? "").length));
    c.width = Math.min(60, Math.max(10, max + 2));
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
