import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { listObservations, listReviewInbox } from "@/server/review";
import { ItemStatusBadge } from "@/components/status";
import { formatDate } from "@/components/labels";

export default async function PendientesPage() {
  const { ctx } = await requireAccess();
  const [inbox, observations] = await Promise.all([listReviewInbox(ctx), listObservations(ctx)]);
  const isReviewer = ctx.memberships.some((m) => m.kind === "MANDANTE" && (m.role === "ORG_ADMIN" || m.role === "EVALUADOR"));
  const isContratista = ctx.memberships.some((m) => m.kind === "CONTRATISTA");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Pendientes</h1>

      {isContratista && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <header className="border-b border-slate-200 px-5 py-3">
            <h2 className="font-semibold">Documentos para corregir · {observations.length}</h2>
            <p className="text-sm text-slate-500">Una mandante pidió corregirlos. Carga una versión nueva y volverá a revisión.</p>
          </header>
          {observations.length === 0 ? (
            <p className="px-5 py-4 text-sm text-slate-600">No tienes observaciones pendientes.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {observations.map((o) => (
                <li key={o.reviewId} className="space-y-1 px-5 py-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link href={o.href} className="font-medium text-blue-700 underline">
                      {o.text}
                    </Link>
                    <ItemStatusBadge status={o.outcome} />
                  </div>
                  <div className="text-slate-600">
                    {o.subject} · {o.mandante} · {formatDate(o.reviewedAt)}
                  </div>
                  {o.comment && <div className="rounded-lg bg-amber-50 p-2 text-amber-950">«{o.comment}»</div>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isReviewer && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <header className="border-b border-slate-200 px-5 py-3">
            <h2 className="font-semibold">Documentos por revisar · {inbox.length}</h2>
            <p className="text-sm text-slate-500">Los más antiguos primero.</p>
          </header>
          {inbox.length === 0 ? (
            <p className="px-5 py-4 text-sm text-slate-600">No hay documentos esperando tu revisión.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {inbox.map((x) => (
                <li key={`${x.versionId}-${x.mandanteId}`} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <Link href={x.href} className="font-medium text-blue-700 underline">
                      {x.text}
                    </Link>
                    <div className="text-slate-600">
                      {x.contratista} · {x.subject} · cargado el {formatDate(x.uploadedAt)}
                    </div>
                  </div>
                  <ItemStatusBadge status={x.expired ? "VENCIDO" : "EN_REVISION"} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!isContratista && !isReviewer && <p className="text-slate-600">No tienes tareas pendientes.</p>}
    </div>
  );
}
