import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { A_MEDIDA, HOMOLOGACION, getRequestForTeam, listGenerable } from "@/server/service";
import { formatDate, orgTypeLabel } from "@/components/labels";
import { MOTIVOS, parseMotivos } from "@/lib/motivos";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/cards";
import { StatusPill } from "@/components/ui/status-pill";
import { ActionForm } from "@/components/action-form";
import { Field, Select, TextInput, inputClass } from "@/components/fields";
import { addDocumentAction, askClientAction, closeRequestAction } from "../../actions";
import { roleName, teamDocStatus, teamRequestStatus } from "../../labels";

export const metadata: Metadata = { title: "Solicitud del cliente · Homologa Prevención" };

const ANSWER_LABELS: Record<string, string> = {
  faena: "Obra o faena",
  ubicacion: "Ubicación",
  contratante: "Empresa que lo contrata",
  inicio: "Inicio",
  trabajadores: "Personas en la obra",
  tareasCriticas: "Tareas",
};
const tri = (v: boolean | null | undefined) => (v === true ? "Sí" : v === false ? "No" : "No sabe");

export default async function EquipoSolicitudPage({ params }: PageProps<"/equipo/solicitudes/[id]">) {
  const { ctx } = await requireAccess();
  const data = await getRequestForTeam(ctx, (await params).id).catch((e) => {
    if (e instanceof AccessDenied) notFound();
    throw e;
  });
  if (!data) notFound();
  const { request: r, role } = data;
  const p = r.organization.companyProfile;
  const answers = r.answers as Record<string, unknown>;
  const porConfirmar = Array.isArray(answers.porConfirmar) ? (answers.porConfirmar as string[]) : [];
  const motivos = parseMotivos(Array.isArray(answers.motivos) ? answers.motivos : []);
  const st = teamRequestStatus[r.status];
  const inRequest = new Set(r.documents.map((d) => d.code));
  const addable = (await listGenerable()).filter((g) => !inRequest.has(g.code));
  const isMandante = r.organization.kind === "MANDANTE";
  const extra = Object.entries(HOMOLOGACION).filter(([code, h]) => !inRequest.has(code) && (!h.soloMandante || isMandante));
  const canClose = r.status !== "ENTREGADA" && r.documents.every((d) => d.status === "ENTREGADO");

  return (
    <div className="space-y-8">
      <Link href="/equipo" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-marino">
        <ArrowLeft className="size-5" aria-hidden /> Bandeja del equipo
      </Link>
      <PageHeader title={r.organization.legalName} description={`${orgTypeLabel(r.organization)} · RUT ${r.organization.rut} · pedida el ${formatDate(r.createdAt)}`} actions={<StatusPill tone={st.tone}>{st.label}</StatusPill>} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-xl font-extrabold text-marino">Lo que pidió el cliente</h2>
          <p className="mt-2 text-lg">«{r.need}»</p>
          {motivos.length > 0 && <p className="mt-2 text-base"><strong>Para qué:</strong> {motivos.map((m) => MOTIVOS[m]).join(" · ")}</p>}
          {typeof answers.comentarios === "string" && answers.comentarios && (
            <div className="mt-3 rounded-2xl bg-amber-50 p-3">
              <p className="text-sm font-bold text-amber-900">Además nos contó:</p>
              <p className="text-base">«{answers.comentarios}»</p>
            </div>
          )}
          <dl className="mt-4 space-y-1 text-base">
            {Object.entries(ANSWER_LABELS)
              .filter(([k]) => answers[k])
              .map(([k, label]) => (
                <div key={k}>
                  <dt className="inline font-semibold">{label}: </dt>
                  <dd className="inline">{String(answers[k])}</dd>
                </div>
              ))}
          </dl>
          {porConfirmar.length > 0 && (
            <p className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
              Requieren tu evaluación (no se pudo decidir solo con las respuestas): {porConfirmar.join(", ")}.
            </p>
          )}
        </Card>
        <Card>
          <h2 className="text-xl font-extrabold text-marino">Datos de la empresa</h2>
          <dl className="mt-2 space-y-1 text-base">
            <div><dt className="inline font-semibold">Actividad: </dt><dd className="inline">{p?.economicActivity ?? "No informada"}</dd></div>
            <div><dt className="inline font-semibold">Trabajadores: </dt><dd className="inline">{p?.dotacion ?? "No informado"}</dd></div>
            <div><dt className="inline font-semibold">Con contrato: </dt><dd className="inline">{tri(p?.tieneTrabajadoresDependientes)}</dd></div>
            <div><dt className="inline font-semibold">Entrega EPP: </dt><dd className="inline">{tri(p?.entregaEpp)}</dd></div>
            <div><dt className="inline font-semibold">Productos químicos: </dt><dd className="inline">{tri(p?.usaSustanciasQuimicas)}</dd></div>
            <div><dt className="inline font-semibold">Exposición a riesgos de salud: </dt><dd className="inline">{tri(p?.tieneExposiciones)}</dd></div>
            <div><dt className="inline font-semibold">Cargos con licencia: </dt><dd className="inline">{tri(p?.cargosRequierenLicencias)}</dd></div>
            <div><dt className="inline font-semibold">Tareas peligrosas: </dt><dd className="inline">{tri(p?.tareasConProcedimiento)}</dd></div>
          </dl>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold text-marino">Propuestas de documento</h2>
        {r.documents.length === 0 && (
          <p className="text-lg text-slate-600">
            No se generaron propuestas automáticas (por ejemplo, porque esta empresa ya pidió esos documentos antes). Agrega los que correspondan o cierra la solicitud.
          </p>
        )}
        <ul className="space-y-3">
          {r.documents.map((d) => {
            const ds = teamDocStatus[d.status];
            return (
              <li key={d.id}>
                <Link href={`/equipo/documentos/${d.id}`} className="flex items-center gap-3 rounded-3xl border-2 border-borde bg-white p-5 hover:border-marino/30">
                  <div className="flex-1">
                    <p className="text-lg font-bold text-marino">{d.code === A_MEDIDA ? "A medida" : d.code} · {d.title}</p>
                    <p className="text-sm text-slate-600">
                      Lo aprueba: {roleName[d.reviewerRole]}
                      {d.reviewerRole === role && d.status === "EN_REVISION" && <strong className="text-marino"> · te toca a ti</strong>}
                    </p>
                  </div>
                  <StatusPill tone={ds.tone}>{ds.label}</StatusPill>
                  <ArrowRight className="size-6 text-slate-400" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
        <ActionForm action={addDocumentAction} submitLabel="Agregar documento" pendingLabel="Agregando…" className="space-y-3 rounded-3xl bg-slate-50 p-5">
          <input type="hidden" name="requestId" value={r.id} />
          <Field label="Agregar otro documento a esta solicitud">
            <Select name="code" required defaultValue="">
              <option value="" disabled>
                Elige…
              </option>
              <option value={A_MEDIDA}>Otro documento a medida (escribe el nombre abajo)</option>
              {extra.length > 0 && (
                <optgroup label="Documentos de homologación">
                  {extra.map(([code, h]) => (
                    <option key={code} value={code}>
                      {h.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {addable.length > 0 && (
                <optgroup label="Documentos legales del catálogo">
                  {addable.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.code} · {g.version.originalText}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Field>
          <Field label="Nombre del documento a medida" hint="Solo si elegiste «Otro documento a medida». Por ejemplo: AST para trabajo en altura en techumbre.">
            <TextInput name="title" maxLength={200} />
          </Field>
        </ActionForm>
        {canClose && (
          <ActionForm action={closeRequestAction} submitLabel="Cerrar solicitud" pendingLabel="Cerrando…" className="space-y-3 rounded-3xl bg-slate-50 p-5">
            <input type="hidden" name="requestId" value={r.id} />
            <Field label="Cerrar sin más documentos: escribe al cliente por qué">
              <textarea name="text" required rows={3} className={inputClass} placeholder="Por ejemplo: ya tienes todos tus documentos al día en «Mis documentos»." />
            </Field>
          </ActionForm>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-extrabold text-marino">Conversación con el cliente</h2>
        <ul className="space-y-3">
          {r.messages.map((m) => (
            <li key={m.id} className={`max-w-[85%] rounded-3xl p-4 ${m.fromTeam ? "ml-auto bg-marino text-white" : "bg-emerald-50 text-marino"}`}>
              <p className="text-xs font-bold tracking-wide uppercase opacity-80">{m.fromTeam ? "Equipo" : "Cliente"} · {formatDate(m.createdAt)}</p>
              <p className="mt-1 whitespace-pre-line">{m.text}</p>
            </li>
          ))}
        </ul>
        <ActionForm action={askClientAction} submitLabel="Pedir información al cliente" pendingLabel="Enviando…">
          <input type="hidden" name="requestId" value={r.id} />
          <textarea name="text" required rows={3} className={inputClass} placeholder="¿Qué necesitas que te responda el cliente?" aria-label="Pregunta para el cliente" />
        </ActionForm>
      </section>
    </div>
  );
}
