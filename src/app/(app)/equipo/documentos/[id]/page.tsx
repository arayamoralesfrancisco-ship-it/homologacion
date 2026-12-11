import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileSignature, Lightbulb } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { SIGNED_ACCEPT, fileKindLabel, getDocumentForTeam } from "@/server/service";
import { A_MEDIDA } from "@/lib/documentos";
import { formatDate } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { Alert } from "@/components/ui/alert";
import { StatusPill } from "@/components/ui/status-pill";
import { ActionForm } from "@/components/action-form";
import { FileInput } from "@/components/file-input";
import { inputClass } from "@/components/fields";
import { buttonClass } from "@/components/ui/button";
import { approveAction, attachSignedAction, saveContentAction } from "../../actions";
import { roleName, teamDocStatus } from "../../labels";

export const metadata: Metadata = { title: "Revisar documento · Homologa Prevención" };

export default async function EquipoDocumentoPage({ params }: PageProps<"/equipo/documentos/[id]">) {
  const { ctx } = await requireAccess();
  const data = await getDocumentForTeam(ctx, (await params).id).catch((e) => {
    if (e instanceof AccessDenied) notFound();
    throw e;
  });
  if (!data) notFound();
  const { doc, role } = data;
  const current = doc.versions[0];
  const st = teamDocStatus[doc.status];
  const delivered = doc.status === "ENTREGADO";
  const myTurn = doc.reviewerRole === role;
  const answers = doc.request.answers as { porConfirmar?: string[] };
  const porConfirmar = answers.porConfirmar?.includes(doc.code);
  const latest = doc.files[0];
  const canDeliver = myTurn && latest && latest.number !== doc.deliveredFileNumber;

  // Sugerencias según lo que la app ya sabe del documento y del cliente.
  const pending = [...current.content.matchAll(/\[COMPLETAR:?\s*([^\]]*)\]/g)].map((m) => m[1].trim() || "dato faltante");
  const dotacion = doc.request.organization.companyProfile?.dotacion ?? null;
  const tips = [
    pending.length > 0 &&
      `${pending.length === 1 ? "Queda 1 parte" : `Quedan ${pending.length} partes`} por completar: ${[...new Set(pending)].join("; ")}. En el Word salen resaltadas en amarillo.`,
    porConfirmar && "Con las respuestas del cliente no se pudo decidir si este documento le corresponde. Confírmalo antes de entregarlo; si no corresponde, pídele información al cliente.",
    dotacion !== null && dotacion > 25 && `La empresa declara ${dotacion} trabajadores: le corresponde Comité Paritario de Higiene y Seguridad.`,
    dotacion !== null && dotacion > 100 && "Con más de 100 trabajadores también le corresponde Departamento de Prevención de Riesgos.",
    "Verifica que cada norma citada esté vigente en bcn.cl.",
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <Link href={`/equipo/solicitudes/${doc.requestId}`} className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-marino">
        <ArrowLeft className="size-5" aria-hidden /> {doc.request.organization.legalName}
      </Link>
      <PageHeader
        title={doc.title}
        description={`${doc.code === A_MEDIDA ? "A medida" : doc.code} · lo firma: ${roleName[doc.reviewerRole]}`}
        actions={<StatusPill tone={st.tone}>{st.label}</StatusPill>}
      />

      {delivered && (
        <Alert tone="ok" title="Firmado y entregado">
          Entregado el {formatDate(doc.approvedAt)} (archivo {doc.deliveredFileNumber ?? "PDF de la app"}, {fileKindLabel(doc.mimeType)}).{" "}
          <a href={`/api/servicio/${doc.id}`} className="inline-flex items-center gap-1 font-bold underline">
            <Download className="size-4" aria-hidden /> Descargar lo que recibió el cliente
          </a>
        </Alert>
      )}
      {!myTurn && (
        <Alert tone="info" title={`Este documento lo firma un ${roleName[doc.reviewerRole].toLowerCase()}`}>
          Puedes revisarlo y corregir el borrador, pero solo un {roleName[doc.reviewerRole].toLowerCase()} adjunta el documento firmado y lo entrega.
        </Alert>
      )}

      <section className="rounded-3xl border-2 border-sky-200 bg-sky-50 p-6">
        <h2 className="text-2xl font-extrabold text-marino">Cómo entregar este documento</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-6 text-base text-slate-800">
          <li>Prepara el documento como prefieras: en Word, Excel o el programa que uses.</li>
          <li>Si te sirve, parte desde el <strong>borrador de ayuda</strong> que está más abajo. Es opcional.</li>
          <li>Fírmalo y agrega tu número de registro SEREMI.</li>
          <li>Adjúntalo: PDF, Word, Excel, PowerPoint o imagen (mejor PDF, así el cliente no lo modifica por error).</li>
          <li>Toca «Entregar al cliente». El cliente solo recibe lo que tú adjuntas; nunca ve el borrador.</li>
        </ol>
      </section>

      {myTurn && (
        <section className="rounded-3xl border-2 border-emerald-300 bg-emerald-50 p-6">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold text-marino">
            <FileSignature className="size-7" aria-hidden /> Tu documento firmado
          </h2>
          {latest ? (
            <p className="mt-1 text-base text-slate-700">
              Último adjunto: <strong>archivo {latest.number}</strong> ({fileKindLabel(latest.mimeType)}, {formatDate(latest.createdAt)}){" "}
              <a href={`/api/equipo/firmado/${latest.id}`} className="font-bold underline">revisar</a>
              {latest.number === doc.deliveredFileNumber && " · ya entregado al cliente"}
            </p>
          ) : (
            <p className="mt-1 text-base text-slate-700">Aún no adjuntas tu documento.</p>
          )}
          <div className="mt-4">
            <ActionForm action={attachSignedAction} submitLabel={latest ? "Adjuntar otro archivo" : "Adjuntar documento firmado"} pendingLabel="Subiendo…">
              <input type="hidden" name="id" value={doc.id} />
              <label className="block">
                <span className="text-base font-semibold text-slate-800">PDF, Word, Excel, PowerPoint o imagen, hasta 4 MB</span>
                <FileInput name="file" accept={SIGNED_ACCEPT} />
              </label>
            </ActionForm>
          </div>
          {canDeliver && (
            <div className="mt-6 border-t border-emerald-200 pt-5">
              <p className="mb-3 text-base text-slate-700">
                {delivered
                  ? `El cliente pasará a descargar el archivo ${latest.number} y recibirá un aviso. El anterior queda en el historial.`
                  : `El cliente recibirá el archivo ${latest.number} y un aviso. Queda registrado con tu nombre y la fecha.`}
              </p>
              <ActionForm action={approveAction} submitLabel={delivered ? "Entregar versión nueva" : "Entregar al cliente"} pendingLabel="Entregando…" big>
                <input type="hidden" name="id" value={doc.id} />
              </ActionForm>
            </div>
          )}
        </section>
      )}

      <section className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-6">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-marino">
          <Lightbulb className="size-6 text-amber-600" aria-hidden /> Borrador de ayuda (opcional)
        </h2>
        <p className="mt-2 text-base text-slate-800">
          Te dejamos un borrador con los datos del cliente para ahorrarte tiempo. Úsalo solo si te sirve: puedes completarlo, cambiarlo o hacer tu propio
          documento desde cero. El cliente nunca lo ve.
        </p>
        <a href={`/api/equipo/borrador/${doc.id}`} className={`${buttonClass.secondary} mt-4 gap-2`}>
          <Download className="size-5" aria-hidden /> Descargar borrador de ayuda (Word)
        </a>
        <h3 className="mt-5 text-lg font-bold text-marino">Sugerencias</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-6 text-base text-slate-800">
          {tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <details className="mt-5 rounded-2xl border border-amber-200 bg-white p-4">
          <summary className="cursor-pointer text-lg font-bold text-marino">Corregir el borrador aquí</summary>
          <p className="mt-2 mb-3 text-sm text-slate-600">Si prefieres, corrige el texto aquí antes de descargar el Word. Cada vez que guardas queda una versión nueva.</p>
          <ActionForm action={saveContentAction} submitLabel="Guardar cambios (nueva versión)" pendingLabel="Guardando…">
            <input type="hidden" name="id" value={doc.id} />
            <textarea name="content" defaultValue={current.content} rows={28} className={`${inputClass} font-mono text-sm leading-relaxed`} aria-label="Contenido del borrador" />
          </ActionForm>
        </details>
      </section>

      <details className="rounded-3xl border border-borde bg-white p-5">
        <summary className="cursor-pointer text-lg font-bold text-marino">
          Historial ({doc.files.length} {doc.files.length === 1 ? "archivo firmado" : "archivos firmados"}, {doc.versions.length} versiones del borrador de ayuda)
        </summary>
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          {doc.files.map((f) => (
            <li key={f.id}>
              Archivo firmado {f.number} · {fileKindLabel(f.mimeType)} · {formatDate(f.createdAt)} · huella {f.sha256.slice(0, 12)}…
              {f.number === doc.deliveredFileNumber && " · entregado"}{" "}
              <a href={`/api/equipo/firmado/${f.id}`} className="underline">descargar</a>
            </li>
          ))}
          {doc.versions.map((v) => (
            <li key={v.id}>
              Borrador versión {v.version} · {formatDate(v.createdAt)} · huella {v.sha256.slice(0, 12)}…
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
