import "server-only";
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { AccessContext } from "./access";
import { listAssignmentStates, listExpiring, type ReportFilter } from "./overview";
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

export async function buildReport(ctx: AccessContext, type: ReportType, filter: ReportFilter = {}): Promise<Table> {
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
      const today = new Date(new Date().toISOString().slice(0, 10));
      // Sin período: vencidos y los próximos 90 días. Con período: los que vencen dentro de él.
      const days = filter.to ? Math.max(0, Math.ceil((filter.to.getTime() - today.getTime()) / 86400000)) : 90;
      const rows = (await listExpiring(ctx, days)).filter((r) => (!filter.from || r.expiresAt >= filter.from) && (!filter.to || r.expiresAt <= filter.to));
      return {
        columns: ["Empresa", "Trabajador", "RUT", "Contrato", "Código", "Documento", "Vence", "Estado"],
        rows: rows
          .filter((r) => (!filter.contractId || r.contractId === filter.contractId) && (!filter.siteId || r.siteId === filter.siteId))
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
  wb.creator = "Homologa Prevención";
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

/** PDF tabular sencillo (A4 horizontal). Las fuentes estándar solo cubren Latin-1: lo demás se reemplaza por «?». */
export async function toPdf(t: Table, title: string, subtitle: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setCreator("Homologa Prevención");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const clean = (v: string) => v.replace(/[^\x20-\x7E\xA0-\xFF]/g, (c) => ({ "–": "-", "—": "-", "“": '"', "”": '"', "‘": "'", "’": "'", "…": "..." })[c] ?? "?");
  const [W, H, M, SIZE, ROW] = [842, 595, 32, 7.5, 12];
  const text = t.rows.map((r) => r.map((c) => clean(String(safeCell(c)))));
  const head = t.columns.map(clean);
  // Ancho de cada columna según su contenido (acotado), escalado al ancho útil.
  const natural = head.map((h, i) => Math.min(220, Math.max(bold.widthOfTextAtSize(h, SIZE), ...text.slice(0, 300).map((r) => font.widthOfTextAtSize(r[i], SIZE))) + 8));
  const scale = Math.min(1, (W - 2 * M) / natural.reduce((a, b) => a + b, 0));
  const widths = natural.map((w) => w * scale);
  const fit = (s: string, w: number, f = font) => {
    if (f.widthOfTextAtSize(s, SIZE) <= w - 4) return s;
    let out = s;
    while (out.length > 1 && f.widthOfTextAtSize(out + "...", SIZE) > w - 4) out = out.slice(0, -1);
    return out + "...";
  };
  let page = pdf.addPage([W, H]);
  let y = H - M;
  const header = (first: boolean) => {
    if (first) {
      page.drawText(clean(title), { x: M, y, size: 14, font: bold });
      y -= 16;
      page.drawText(clean(subtitle), { x: M, y, size: 8, font, color: rgb(0.35, 0.35, 0.4) });
      y -= 18;
    }
    let x = M;
    page.drawRectangle({ x: M, y: y - 3, width: W - 2 * M, height: ROW, color: rgb(0.93, 0.94, 0.96) });
    head.forEach((h, i) => {
      page.drawText(fit(h, widths[i], bold), { x: x + 2, y, size: SIZE, font: bold });
      x += widths[i];
    });
    y -= ROW;
  };
  header(true);
  if (!text.length) page.drawText("Sin resultados para los filtros elegidos.", { x: M, y, size: 9, font });
  for (const r of text) {
    if (y < M) {
      page = pdf.addPage([W, H]);
      y = H - M;
      header(false);
    }
    let x = M;
    r.forEach((c, i) => {
      page.drawText(fit(c, widths[i]), { x: x + 2, y, size: SIZE, font });
      x += widths[i];
    });
    y -= ROW;
  }
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(`Página ${i + 1} de ${pages.length}`, { x: W - M - 70, y: M / 2, size: 7, font, color: rgb(0.5, 0.5, 0.5) }));
  return Buffer.from(await pdf.save());
}
