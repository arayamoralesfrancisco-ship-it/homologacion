import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Download, FilePlus2, FolderOpen } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { formatDate } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/cards";
import { buttonClass } from "@/components/ui/button";
import { RequestTracker } from "@/components/ui/request-tracker";
import { fileKindLabel, listDelivered, listRequests } from "@/server/service";
import { signersById } from "@/server/professional";

export const metadata: Metadata = { title: "Mis documentos · Homologa Prevención" };

export default async function DocumentosHubPage() {
  const { ctx } = await requireAccess();
  const [delivered, requests] = await Promise.all([listDelivered(ctx), listRequests(ctx)]);
  const signers = await signersById(delivered.map((d) => d.approvedById));
  const open = requests.filter((r) => r.status !== "ENTREGADA");
  const canRequest = ctx.memberships.some((m) => m.role === "ORG_ADMIN");
  const pedir = canRequest && (
    <Link href="/solicitudes/nueva" className={`${buttonClass.bigGreen} sm:w-auto`}>
      <FilePlus2 className="size-6" aria-hidden /> Pedir documentos
    </Link>
  );

  return (
    <div className="space-y-10">
      <PageHeader title="Mis documentos" description="Lo que tu prevencionista te prepara y firma." />

      {open.length > 0 && (
        <section aria-labelledby="en-preparacion" className="space-y-4">
          <h2 id="en-preparacion" className="text-2xl font-extrabold text-marino">
            En preparación
          </h2>
          <ul className="space-y-3">
            {open.map((r) => (
              <li key={r.id}>
                <Link href={`/solicitudes/${r.id}`} className="block space-y-4 rounded-3xl border-2 border-borde bg-white p-5 hover:border-marino/30">
                  <p className="text-lg font-bold text-marino">
                    «{r.need}» <span className="text-sm font-normal text-slate-500">· pedida el {formatDate(r.createdAt)}</span>
                  </p>
                  <RequestTracker status={r.status} ready={r.documents.filter((d) => d.status === "ENTREGADO").length} total={r.documents.length} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="listos" className="space-y-4">
        <h2 id="listos" className="text-2xl font-extrabold text-marino">
          Listos para descargar
        </h2>
        {delivered.length === 0 ? (
          <EmptyState icon={FolderOpen} title="Todavía no tienes documentos listos" action={open.length === 0 && pedir}>
            <p>Cuando tu prevencionista firme tus documentos, aparecerán aquí para que los descargues.</p>
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {delivered.map((d) => {
              const s = d.approvedById ? signers.get(d.approvedById) : undefined;
              return (
                <li key={d.id} className="flex flex-col gap-3 rounded-3xl border-2 border-emerald-200 bg-white p-5 sm:flex-row sm:items-center">
                  <CheckCircle2 className="size-10 shrink-0 text-emerald-700" aria-hidden />
                  <div className="flex-1">
                    <p className="text-lg font-bold text-marino">{d.title}</p>
                    <p className="text-sm text-slate-600">
                      Firmado por {s ? s.name : "tu prevencionista"}
                      {s?.professionalRegistry ? ` · Registro SEREMI N° ${s.professionalRegistry}` : ""} · {formatDate(d.approvedAt)}
                    </p>
                  </div>
                  <a href={`/api/servicio/${d.id}`} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-esmeralda px-5 text-lg font-bold text-marino">
                    <Download className="size-6" aria-hidden /> Descargar {fileKindLabel(d.mimeType)}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
        {requests.length > 0 && (
          <Link href="/solicitudes" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-marino underline">
            Ver todo lo que he pedido <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </section>

    </div>
  );
}
