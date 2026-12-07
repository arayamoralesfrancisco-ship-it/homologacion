import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { listWorkers } from "@/server/workers";
import { formatRut } from "@/lib/rut";

export default async function TrabajadoresPage() {
  const { ctx } = await requireAccess();
  const workers = await listWorkers(ctx);
  const canAdd = ctx.memberships.some(
    (m) =>
      m.kind === "CONTRATISTA" &&
      (m.role === "ORG_ADMIN" || m.role === "ENCARGADO_DOCUMENTAL"),
  );
  const isMandanteOnly = !ctx.memberships.some((m) => m.kind === "CONTRATISTA");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Trabajadores</h1>
        {canAdd && (
          <Link
            href="/trabajadores/nuevo"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            Agregar trabajador
          </Link>
        )}
      </div>
      {isMandanteOnly && (
        <p className="text-sm text-slate-600">
          Ves a los trabajadores de tus contratistas asignados a tus contratos.
        </p>
      )}
      {workers.length === 0 ? (
        <p className="text-slate-600">
          {canAdd
            ? "Aún no registras trabajadores. Empieza con «Agregar trabajador»."
            : "No hay trabajadores asignados a tus contratos."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {workers.map((w) => (
            <li key={w.id}>
              <Link
                href={`/trabajadores/${w.id}`}
                className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-slate-50"
              >
                <div>
                  <div className="font-medium">
                    {w.firstName} {w.lastName}
                  </div>
                  <div className="text-sm text-slate-500">
                    {formatRut(w.rut)} · {w.position} · {w.employer.legalName}
                  </div>
                </div>
                <div className="text-sm text-slate-500">
                  {w.assignments.length === 0
                    ? "Sin asignación"
                    : w.assignments.map((a) => a.contract.code).join(", ")}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
