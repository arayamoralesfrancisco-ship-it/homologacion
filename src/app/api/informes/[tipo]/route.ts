import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/current";
import { getAccessContext, getContract } from "@/server/access";
import { audit } from "@/server/audit";
import { buildReport, REPORTS, toCsv, toXlsx, type ReportType } from "@/server/reports";

export async function GET(req: Request, { params }: RouteContext<"/api/informes/[tipo]">) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });
  const { tipo } = await params;
  if (!(tipo in REPORTS)) return new NextResponse("No encontrado", { status: 404 });
  const type = tipo as ReportType;
  const url = new URL(req.url);
  const format = url.searchParams.get("formato") === "csv" ? "csv" : "xlsx";
  const ctx = await getAccessContext(user.id);
  const contractId = url.searchParams.get("contrato") || undefined;
  if (contractId && !(await getContract(ctx, contractId))) return new NextResponse("No encontrado", { status: 404 });

  const table = await buildReport(ctx, type, { contractId });
  await audit({
    action: "REPORT_EXPORTED",
    actorUserId: user.id,
    entityType: "report",
    entityId: type,
    metadata: { format, contractId: contractId ?? null, rows: table.rows.length },
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `${type}-${stamp}.${format}`;
  const body = format === "csv" ? toCsv(table) : await toXlsx(table, REPORTS[type].title);
  return new NextResponse(new Uint8Array(Buffer.from(body)), {
    headers: {
      "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
