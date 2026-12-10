import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { getRequestForClient } from "@/server/service";
import { formatDate } from "@/components/labels";
import { Alert } from "@/components/ui/alert";
import { StatusPill } from "@/components/ui/status-pill";
import { RequestTracker } from "@/components/ui/request-tracker";
import { ProfessionalCard } from "@/components/ui/professional-card";
import { getProfessional } from "@/server/professional";
import { ActionForm } from "@/components/action-form";
import { inputClass } from "@/components/fields";
import { documentStatus } from "../labels";
import { replyAction } from "../actions";

export const metadata: Metadata = { title: "Solicitud · Homologa Prevención" };

export default async function SolicitudPage({ params, searchParams }: PageProps<"/solicitudes/[id]">) {
  const { ctx } = await requireAccess();
  const r = await getRequestForClient(ctx, (await params).id);
  if (!r) notFound();
  const sent = (await searchParams).enviada === "1";
  const pro = await getProfessional();

  return (
    <div className="space-y-8">
      <Link href="/documentos" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-marino">
        <ArrowLeft className="size-5" aria-hidden /> Mis documentos
      </Link>

      {sent && (
        <Alert tone="ok" title="¡Listo! Recibimos tu solicitud">
          {pro ? `${pro.name} ya fue avisado.` : "Nuestro equipo ya fue avisado."} Te avisaremos aquí en la app cuando tus documentos estén listos o si necesitamos algo más.
        </Alert>
      )}

      <section className="space-y-5 rounded-3xl border-2 border-borde bg-white p-6">
        <header>
          <p className="text-sm font-bold tracking-widest text-slate-500 uppercase">Tu solicitud del {formatDate(r.createdAt)}</p>
          <h1 className="text-2xl leading-tight font-extrabold text-marino sm:text-3xl">«{r.need}»</h1>
        </header>
        <RequestTracker status={r.status} ready={r.documents.filter((d) => d.status === "ENTREGADO").length} total={r.documents.length} />
      </section>

      {pro && <ProfessionalCard p={pro} />}

      {r.status === "INFORMACION_PENDIENTE" && (
        <section className="space-y-3 rounded-3xl border-2 border-amber-300 bg-amber-50 p-6">
          <h2 className="text-2xl font-extrabold text-amber-900">{pro ? `${pro.name.split(" ")[0]} necesita un dato tuyo` : "Necesitamos un dato tuyo"}</h2>
          <ActionForm action={replyAction} submitLabel="Enviar respuesta" pendingLabel="Enviando…" big>
            <input type="hidden" name="requestId" value={r.id} />
            <textarea name="text" required rows={4} className={`${inputClass} text-lg`} placeholder="Escribe aquí tu respuesta" aria-label="Tu respuesta" />
          </ActionForm>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold text-marino">Tus documentos</h2>
        {r.documents.length === 0 ? (
          <p className="rounded-3xl bg-white p-6 text-lg text-slate-700">
            {r.status === "ENTREGADA"
              ? "Esta solicitud no necesitó documentos nuevos. Lee abajo el mensaje de tu prevencionista."
              : "Tu prevencionista está revisando tu caso para decirte qué documentos te corresponden."}
          </p>
        ) : (
          <ul className="space-y-3">
            {r.documents.map((d) => {
              const ds = documentStatus[d.status];
              return (
                <li key={d.id} className="flex flex-col gap-3 rounded-3xl border-2 border-borde bg-white p-5 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="text-lg font-bold text-marino">{d.title}</p>
                    <div className="mt-2">
                      <StatusPill tone={ds.tone}>{ds.label}</StatusPill>
                    </div>
                  </div>
                  {d.status === "ENTREGADO" && (
                    <a
                      href={`/api/servicio/${d.id}`}
                      className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-esmeralda px-5 text-lg font-bold text-marino"
                    >
                      <Download className="size-6" aria-hidden /> Descargar
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {r.messages.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-extrabold text-marino">Conversación</h2>
          <ul className="space-y-3">
            {r.messages.map((m) => (
              <li key={m.id} className={`max-w-[85%] rounded-3xl p-4 text-base ${m.fromTeam ? "bg-marino text-white" : "ml-auto bg-emerald-50 text-marino"}`}>
                <p className="text-xs font-bold tracking-wide uppercase opacity-80">{m.fromTeam ? (pro?.name ?? "Tu prevencionista") : "Tú"} · {formatDate(m.createdAt)}</p>
                <p className="mt-1 whitespace-pre-line">{m.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
