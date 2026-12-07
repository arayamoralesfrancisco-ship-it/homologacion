import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { getOverview } from "@/server/overview";
import { HabilitationBadge, ItemStatusBadge } from "@/components/status";
import { formatDate } from "@/components/labels";

function Section({
  id,
  title,
  hint,
  count,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-4 rounded-2xl border border-slate-200 bg-white"
    >
      <header className="border-b border-slate-200 px-5 py-3">
        <h2 className="font-semibold">
          {title} <span className="font-normal text-slate-500">· {count}</span>
        </h2>
        {hint && <p className="text-sm text-slate-500">{hint}</p>}
      </header>
      {children}
    </section>
  );
}

const Empty = ({ text }: { text: string }) => (
  <p className="px-5 py-4 text-sm text-slate-600">{text}</p>
);

export default async function PendientesPage() {
  const { ctx } = await requireAccess();
  const o = await getOverview(ctx);
  const expiring = [...o.vencidos, ...o.porVencer];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">
        {o.isContratista && !o.isReviewer
          ? "Lo que me falta"
          : o.isReviewer && !o.isContratista
            ? "Documentos por revisar"
            : "Pendientes"}
      </h1>

      {o.isContratista && (
        <Section
          id="corregir"
          title="Documentos para corregir"
          count={o.observations.length}
          hint="Una mandante pidió corregirlos. Carga una versión nueva o responde la observación, y volverá a revisión."
        >
          {o.observations.length === 0 ? (
            <Empty text="No tienes observaciones pendientes." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {o.observations.map((x) => (
                <li key={x.reviewId} className="space-y-1 px-5 py-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link
                      href={x.href}
                      className="font-medium text-blue-700 underline"
                    >
                      {x.text}
                    </Link>
                    <ItemStatusBadge status={x.outcome} />
                  </div>
                  <div className="text-slate-600">
                    {x.subject} · {x.mandante} · {formatDate(x.reviewedAt)}
                  </div>
                  {x.comment && (
                    <div className="rounded-lg bg-amber-50 p-2 text-amber-950">
                      «{x.comment}»
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {o.isReviewer && (
        <Section
          id="revisar"
          title="Documentos por revisar"
          count={o.inbox.length}
          hint="Los más antiguos primero."
        >
          {o.inbox.length === 0 ? (
            <Empty text="No hay documentos esperando tu revisión." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {o.inbox.map((x) => (
                <li
                  key={`${x.versionId}-${x.mandanteId}`}
                  className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={x.href}
                      className="font-medium text-blue-700 underline"
                    >
                      {x.text}
                    </Link>
                    <div className="text-slate-600">
                      {x.contratista} · {x.subject} · cargado el{" "}
                      {formatDate(x.uploadedAt)}
                    </div>
                    {x.response && (
                      <div className="mt-1 rounded-lg bg-sky-50 p-2 text-sky-950">
                        La empresa respondió tu observación: «{x.response}»
                      </div>
                    )}
                  </div>
                  <ItemStatusBadge
                    status={x.expired ? "VENCIDO" : "EN_REVISION"}
                  />
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {o.isReviewer && (
        <Section
          id="habilitar"
          title="Trabajadores listos para habilitar"
          count={o.listasParaHabilitar.length}
          hint="Todo lo que corresponde está aprobado y vigente. Falta tu decisión."
        >
          {o.listasParaHabilitar.length === 0 ? (
            <Empty text="Ningún trabajador espera tu decisión." />
          ) : (
            <AssignmentList rows={o.listasParaHabilitar} />
          )}
        </Section>
      )}

      {o.requierenRevision.length > 0 && (
        <Section
          id="requieren-revision"
          title="Habilitaciones que requieren revisión"
          count={o.requierenRevision.length}
          hint="Estaban habilitados, pero algo cambió: un documento venció, se reemplazó o tiene observaciones."
        >
          <AssignmentList rows={o.requierenRevision} />
        </Section>
      )}

      <Section
        id="vencimientos"
        title="Documentos vencidos o por vencer"
        count={expiring.length}
        hint="Vencidos y los que vencen en los próximos 30 días."
      >
        {expiring.length === 0 ? (
          <Empty text="No hay documentos vencidos ni por vencer." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {expiring.map((x) => (
              <li
                key={x.versionId}
                className="flex flex-wrap items-start justify-between gap-2 px-5 py-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={x.href}
                    className="font-medium text-blue-700 underline"
                  >
                    {x.text}
                  </Link>
                  <div className="text-slate-600">
                    {x.company} · {x.subject}
                  </div>
                </div>
                <span
                  className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${x.expired ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}
                >
                  <span aria-hidden>! </span>
                  {x.expired
                    ? `Venció el ${formatDate(x.expiresAt)}`
                    : `Vence el ${formatDate(x.expiresAt)} (${x.daysLeft} días)`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {o.isContratista && (
        <Section
          id="faltantes"
          title="Documentos por cargar o confirmar"
          count={o.missing.length}
          hint="Por trabajador y asignación, y los documentos legales de tu empresa."
        >
          {o.missing.length === 0 ? (
            <Empty text="No faltan documentos." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {o.missing.map((m) => (
                <li
                  key={m.checklistId}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                >
                  <Link
                    href={m.href}
                    className="font-medium text-blue-700 underline"
                  >
                    {m.subject}
                  </Link>
                  <span className="flex flex-wrap gap-2">
                    {m.missing > 0 && (
                      <span className="flex items-center gap-1">
                        <ItemStatusBadge status="FALTA" /> {m.missing}
                      </span>
                    )}
                    {m.toConfirm > 0 && (
                      <span className="flex items-center gap-1">
                        <ItemStatusBadge status="POR_CONFIRMAR" /> {m.toConfirm}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
    </div>
  );
}

type Row = {
  assignmentId: string;
  worker: {
    firstName: string;
    lastName: string;
    employer: { legalName: string };
  };
  contract: { code: string };
  site: { name: string } | null;
  habilitation:
    | "HABILITADO"
    | "NO_HABILITADO"
    | "SIN_DECISION"
    | "REQUIERE_REVISION";
};

function AssignmentList({ rows }: { rows: Row[] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((a) => (
        <li
          key={a.assignmentId}
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
        >
          <div>
            <Link
              href={`/asignaciones/${a.assignmentId}`}
              className="font-medium text-blue-700 underline"
            >
              {a.worker.firstName} {a.worker.lastName}
            </Link>
            <div className="text-slate-600">
              {a.worker.employer.legalName} · {a.contract.code}
              {a.site && <> · {a.site.name}</>}
            </div>
          </div>
          <HabilitationBadge state={a.habilitation} />
        </li>
      ))}
    </ul>
  );
}
