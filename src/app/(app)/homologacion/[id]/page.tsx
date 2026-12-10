import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getCompanyHomologation } from "@/server/review";
import { HabilitationPanel, ItemStatusBadge } from "@/components/status";
import { habilitationAction } from "../../review-actions";

export default async function HomologacionPage({
  params,
}: PageProps<"/homologacion/[id]">) {
  const { id } = await params;
  const { ctx } = await requireAccess();
  const h = await getCompanyHomologation(ctx, id);
  if (!h) notFound();
  const { mandante, contratista, sharesCompanyBook } = h.relationship;
  const isContratista = ctx.memberships.some(
    (m) => m.organizationId === contratista.id,
  );
  const pending = h.items.filter(
    (i) => i.status !== "APROBADO" && i.status !== "NO_CORRESPONDE",
  );

  return (
    <div className="space-y-6">
      <Link
        href="/mi-empresa"
        className="text-sm text-slate-500 hover:underline"
      >
        ← Mi organización
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">
          Homologación de {contratista.legalName}
        </h1>
        <p className="text-slate-600">Ante {mandante.legalName}</p>
        <p className="mt-2 text-sm text-slate-500">
          Evalúa los documentos legales de la empresa. Cada mandante decide por
          su cuenta. La homologación de la empresa no habilita automáticamente a
          sus trabajadores: cada trabajador se habilita en cada asignación.
        </p>
      </div>

      {!sharesCompanyBook && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          {isContratista
            ? "Aún no autorizas a esta mandante a ver tus documentos legales. Hazlo en «Mi organización» para que pueda evaluarte."
            : "La empresa aún no comparte sus documentos legales contigo. Sin ellos no se puede homologar."}
        </p>
      )}

      <HabilitationPanel
        title="Estado de homologación"
        scope="EMPRESA"
        subjectId={h.relationship.id}
        state={h.state}
        summary={h.summary}
        history={h.history}
        canDecide={h.canDecide}
        action={habilitationAction}
        blockedHint="No hay documentos de la empresa para evaluar."
      />

      {h.bookId && (sharesCompanyBook || isContratista) && (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
            <h2 className="font-semibold">
              Lo que falta para homologar · {pending.length}
            </h2>
            <Link
              href={`/mi-empresa/documentos?org=${contratista.id}`}
              className="text-sm text-blue-700 underline"
            >
              {isContratista ? "Ir a mis documentos" : "Revisar documentos"}
            </Link>
          </header>
          {pending.length === 0 ? (
            <p className="px-5 py-4 text-sm text-slate-600">Nada pendiente.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.map((i) => (
                <li
                  key={i.itemId}
                  className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    {i.text}{" "}
                    <span className="text-xs text-slate-400">{i.code}</span>
                  </span>
                  <ItemStatusBadge status={i.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
