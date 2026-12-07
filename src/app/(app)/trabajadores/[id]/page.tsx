import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getWorker } from "@/server/workers";
import { formatRut } from "@/lib/rut";
import { formatDate } from "@/components/labels";
import { ActionForm } from "@/components/action-form";
import { Field, TextInput } from "@/components/fields";
import { anonymizeWorkerAction } from "../actions";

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
      {w.isEmployerAdmin && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
          <h2 className="font-semibold">Datos personales del trabajador</h2>
          <p className="text-slate-600">
            Si la persona pide saber qué datos suyos guardamos, descárgalos y
            entrégaselos. Si pide que se eliminen, puedes anonimizar su nombre,
            RUT y cargo. Los documentos cargados y su historial de revisión se
            conservan, porque pueden ser exigidos en fiscalizaciones; su
            eliminación requiere una revisión aparte.
          </p>
          <a
            href={`/api/trabajadores/${w.id}/datos`}
            className="inline-block rounded-lg border border-slate-300 px-3 py-2"
          >
            Descargar sus datos (JSON)
          </a>
          {w.active && (
            <details className="rounded-lg border border-red-200 p-3">
              <summary className="cursor-pointer font-medium text-red-800">
                Anonimizar a esta persona
              </summary>
              <ActionForm
                action={anonymizeWorkerAction}
                submitLabel="Anonimizar (no se puede deshacer)"
                className="mt-3 space-y-3"
              >
                <input type="hidden" name="workerId" value={w.id} />
                <p className="text-slate-600">
                  Se reemplazan su nombre, RUT y cargo, se borra lo que la IA
                  leyó de sus documentos y se finalizan sus asignaciones
                  activas.
                </p>
                <Field label="Motivo (por ejemplo, la solicitud recibida y su fecha)">
                  <TextInput name="reason" required minLength={10} />
                </Field>
              </ActionForm>
            </details>
          )}
        </section>
      )}
    </div>
  );
}
