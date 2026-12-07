import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { listIntakes } from "@/server/intake";
import { formatDate, kindLabel } from "@/components/labels";
import { formatRut } from "@/lib/rut";

export default async function LevantamientosPage() {
  const { ctx } = await requireAccess();
  let rows;
  try {
    rows = await listIntakes(ctx);
  } catch (e) {
    if (e instanceof AccessDenied) notFound();
    throw e;
  }
  const sent = rows.filter((r) => r.intake?.submittedAt).length;
  return (
    <div className="space-y-6">
      <Link href="/plataforma" className="text-sm text-slate-500 hover:underline">← Administración de la plataforma</Link>
      <div>
        <h1 className="text-2xl font-semibold">Levantamientos de prevención</h1>
        <p className="text-slate-600">{sent} de {rows.length} empresas ya enviaron su información.</p>
      </div>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
            <div>
              {r.intake ? (
                <Link href={`/plataforma/levantamientos/${r.id}`} className="font-medium text-blue-700 underline">{r.legalName}</Link>
              ) : (
                <span className="font-medium">{r.legalName}</span>
              )}
              <div className="text-slate-500">{kindLabel[r.kind]} · RUT {formatRut(r.rut)}</div>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${r.intake?.submittedAt ? "bg-emerald-50 text-emerald-800" : r.intake ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-600"}`}
            >
              {r.intake?.submittedAt ? `Enviado el ${formatDate(r.intake.submittedAt)}` : r.intake ? `Borrador (${formatDate(r.intake.updatedAt)})` : "Sin empezar"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
