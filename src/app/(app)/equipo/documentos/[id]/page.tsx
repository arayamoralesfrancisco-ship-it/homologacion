import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { MISSING, getDocumentForTeam } from "@/server/service";
import { formatDate } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { Alert } from "@/components/ui/alert";
import { StatusPill } from "@/components/ui/status-pill";
import { ActionForm } from "@/components/action-form";
import { inputClass } from "@/components/fields";
import { approveAction, saveContentAction } from "../../actions";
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
  const missing = current.content.split(MISSING).length - 1;
  const st = teamDocStatus[doc.status];
  const delivered = doc.status === "ENTREGADO";
  const myTurn = doc.reviewerRole === role;
  const answers = doc.request.answers as { porConfirmar?: string[] };
  const porConfirmar = answers.porConfirmar?.includes(doc.code);

  return (
    <div className="space-y-6">
      <Link href={`/equipo/solicitudes/${doc.requestId}`} className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-marino">
        <ArrowLeft className="size-5" aria-hidden /> {doc.request.organization.legalName}
      </Link>
      <PageHeader
        title={doc.title}
        description={`${doc.code} · lo aprueba: ${roleName[doc.reviewerRole]} · plantilla ${doc.templateVersion} · versión ${current.version}`}
        actions={<StatusPill tone={st.tone}>{st.label}</StatusPill>}
      />

      {!delivered && porConfirmar && (
        <Alert tone="warn" title="Confirma si este documento le corresponde al cliente">
          Con las respuestas del cliente no se pudo decidir si le aplica. Revísalo antes de aprobar; si no corresponde, pídele información al cliente.
        </Alert>
      )}

      {delivered ? (
        <Alert tone="ok" title="Aprobado y entregado">
          Aprobado el {formatDate(doc.approvedAt)} (versión {doc.approvedVersion}).{" "}
          <a href={`/api/servicio/${doc.id}`} className="inline-flex items-center gap-1 font-bold underline">
            <Download className="size-4" aria-hidden /> Descargar PDF
          </a>
        </Alert>
      ) : missing > 0 ? (
        <Alert tone="warn" title={missing === 1 ? "Queda 1 parte por completar" : `Quedan ${missing} partes por completar`}>
          Reemplaza «[COMPLETAR…]» con el contenido que corresponde. Revisa también la referencia normativa en la fuente oficial. No se puede aprobar mientras quede alguna.
        </Alert>
      ) : (
        <Alert tone="info" title="Listo para aprobar">
          {myTurn ? "Revisa el texto completo y, si está correcto, apruébalo para entregarlo al cliente." : `Este documento lo aprueba un ${roleName[doc.reviewerRole].toLowerCase()}.`}
        </Alert>
      )}

      {!delivered && (
        <ActionForm action={saveContentAction} submitLabel="Guardar cambios (nueva versión)" pendingLabel="Guardando…">
          <input type="hidden" name="id" value={doc.id} />
          <textarea
            name="content"
            defaultValue={current.content}
            rows={28}
            className={`${inputClass} font-mono text-sm leading-relaxed`}
            aria-label="Contenido del documento"
          />
        </ActionForm>
      )}

      {!delivered && myTurn && missing === 0 && (
        <section className="rounded-3xl border-2 border-emerald-300 bg-emerald-50 p-6">
          <h2 className="text-2xl font-extrabold text-marino">Aprobar y entregar</h2>
          <p className="mt-1 mb-4 text-base text-slate-700">
            Se genera el PDF de la versión {current.version} con tu nombre y la fecha, y el cliente recibe un aviso. Queda registrado y no se puede deshacer.
          </p>
          <ActionForm action={approveAction} submitLabel="Aprobar y entregar al cliente" pendingLabel="Aprobando…" big>
            <input type="hidden" name="id" value={doc.id} />
          </ActionForm>
        </section>
      )}

      {delivered && (
        <pre className="rounded-3xl border border-borde bg-white p-6 text-sm whitespace-pre-wrap">{current.content}</pre>
      )}

      <details className="rounded-3xl border border-borde bg-white p-5">
        <summary className="cursor-pointer text-lg font-bold text-marino">Historial de versiones ({doc.versions.length})</summary>
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          {doc.versions.map((v) => (
            <li key={v.id}>
              Versión {v.version} · {formatDate(v.createdAt)} · huella {v.sha256.slice(0, 12)}…
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
