import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/current";
import { getAccessContext, getContract, listSites } from "@/server/access";
import { audit } from "@/server/audit";
import { buildReport, REPORTS, toCsv, toPdf, toXlsx, type ReportType } from "@/server/reports";

export async function GET(req: Request, { params }: RouteContext<"/api/informes/[tipo]">) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });
  const { tipo } = await params;
  if (!(tipo in REPORTS)) return new NextResponse("No encontrado", { status: 404 });
  const type = tipo as ReportType;
  const url = new URL(req.url);
  const f = url.searchParams.get("formato");
  const format = f === "csv" || f === "pdf" ? f : "xlsx";
  const ctx = await getAccessContext(user.id);
  const contractId = url.searchParams.get("contrato") || undefined;
  if (contractId && !(await getContract(ctx, contractId))) return new NextResponse("No encontrado", { status: 404 });

  const siteId = url.searchParams.get("faena") || undefined;
  if (siteId && !(await listSites(ctx)).some((x) => x.id === siteId)) return new NextResponse("No encontrado", { status: 404 });
  const day = (k: string) => {
    const v = url.searchParams.get(k);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(v) : undefined;
  };
  const from = day("desde");
  const to = day("hasta");
  if (from && to && from > to) return new NextResponse("El período no es válido", { status: 400 });

  const table = await buildReport(ctx, type, { contractId, siteId, from, to });
  await audit({
    action: "REPORT_EXPORTED",
    actorUserId: user.id,
    entityType: "report",
    entityId: type,
    metadata: { format, contractId: contractId ?? null, siteId: siteId ?? null, from: from ?? null, to: to ?? null, rows: table.rows.length },
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `${type}-${stamp}.${format}`;
  const fmt = (d?: Date) => (d ? d.toISOString().slice(0, 10) : "…");
  const subtitle = `Generado el ${stamp}${from || to ? ` · período ${fmt(from)} a ${fmt(to)}` : ""}${contractId ? " · filtrado por contrato" : ""}${siteId ? " · filtrado por faena" : ""} · ${table.rows.length} filas`;
  const body = format === "csv" ? toCsv(table) : format === "pdf" ? await toPdf(table, REPORTS[type].title, subtitle) : await toXlsx(table, REPORTS[type].title);
  const contentType = { csv: "text/csv; charset=utf-8", pdf: "application/pdf", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }[format];
  return new NextResponse(new Uint8Array(Buffer.from(body)), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
