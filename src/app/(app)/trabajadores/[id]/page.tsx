import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getWorker } from "@/server/workers";
import { formatRut } from "@/lib/rut";
import { formatDate } from "@/components/labels";

const linkLabel = {
  CONTRATO_TRABAJO: "Contrato de trabajo",
  HONORARIOS: "Honorarios",
  OTRO: "Otro",
} as const;

export default async function TrabajadorPage({
  params,
}: PageProps<"/trabajadores/[id]">) {
  const { id } = await params;
  const { ctx } = await requireAccess();
  const w = await getWorker(ctx, id);
  if (!w) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/trabajadores"
        className="text-sm text-slate-500 hover:underline"
      >
        ← Trabajadores
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">
          {w.firstName} {w.lastName}
        </h1>
        <p className="text-slate-500">
          {formatRut(w.rut)} · {w.position} · {linkLabel[w.link]} ·{" "}
          {w.employer.legalName}
        </p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <h2 className="font-semibold">Asignaciones</h2>
          {w.canEdit && (
            <Link
              href={`/trabajadores/${w.id}/asignar`}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white"
            >
              Asignar a un contrato
            </Link>
          )}
        </header>
        {w.assignments.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-600">
            Aún no tiene asignaciones. Asígnalo a un contrato para ver sus
            requisitos.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {w.assignments.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/asignaciones/${a.id}`}
                  className="block px-5 py-3 hover:bg-slate-50"
                >
                  <div className="font-medium">
                    {a.contract.title}{" "}
                    <span className="font-normal text-slate-500">
                      ({a.contract.code})
                    </span>
                  </div>
                  <div className="text-sm text-slate-500">
                    {a.contract.mandante.legalName}
                    {a.site && <> · {a.site.name}</>}
                    {a.startDate && <> · desde {formatDate(a.startDate)}</>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
