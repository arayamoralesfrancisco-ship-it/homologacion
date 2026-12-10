import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Download, FilePlus2, FileText, FolderOpen, ScanSearch, Users } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { formatDate, orgTypeLabel } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/cards";
import { buttonClass } from "@/components/ui/button";
import { fileKindLabel, listDelivered } from "@/server/service";

export const metadata: Metadata = { title: "Documentos y expedientes · Homologa Prevención" };

type Entry = { href: string; title: string; text: string; icon: typeof FileText };

export default async function DocumentosHubPage() {
  const { ctx } = await requireAccess();
  const delivered = await listDelivered(ctx);
  const canRequest = ctx.memberships.some((m) => m.role === "ORG_ADMIN");
  const entries: Entry[] = [];
  for (const m of ctx.memberships) {
    entries.push({
      href: `/mi-empresa/documentos?org=${m.organizationId}`,
      title: `Documentos legales de ${m.legalName}`,
      text: "Reglamento interno, matriz de riesgos, programa de prevención y otros documentos de la empresa.",
      icon: FileText,
    });
  }
  if (ctx.memberships.some((m) => m.kind === "CONTRATISTA")) {
    entries.push({ href: "/trabajadores", title: "Documentos de trabajadores", text: "La carpeta de ingreso de cada persona, por faena o servicio.", icon: Users });
  }
  if (ctx.memberships.some((m) => m.kind === "MANDANTE")) {
    entries.push({
      href: "/pendientes#revisar",
      title: "Documentos por revisar",
      text: "Lo que tus contratistas cargaron y espera tu revisión.",
      icon: ScanSearch,
    });
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Documentos y expedientes"
        description={
          ctx.memberships.length > 0
            ? `Todo lo documental de ${ctx.memberships.map((m) => `${m.legalName} (${orgTypeLabel(m)})`).join(", ")}.`
            : undefined
        }
      />

      {entries.length > 0 && (
        <section aria-labelledby="gestionas" className="space-y-3">
          <h2 id="gestionas" className="text-lg font-semibold text-marino">
            Documentos que ya gestionas aquí
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {entries.map((e) => (
              <li key={e.href}>
                <Link href={e.href} className="flex min-h-11 gap-3 rounded-2xl border border-borde bg-superficie p-4 hover:shadow-sm">
                  <e.icon className="mt-0.5 size-5 shrink-0 text-marino" aria-hidden />
                  <span className="flex-1">
                    <span className="block font-medium text-marino">{e.title}</span>
                    <span className="block text-sm text-slate-600">{e.text}</span>
                  </span>
                  <ArrowRight className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="expediente" className="space-y-4">
        <h2 id="expediente" className="text-2xl font-extrabold text-marino">
          Documentos entregados por Homologa Prevención
        </h2>
        {delivered.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="Aún no te hemos entregado documentos"
            action={
              canRequest && (
                <Link href="/solicitudes/nueva" className={`${buttonClass.bigGreen} sm:w-auto`}>
                  <FilePlus2 className="size-6" aria-hidden /> Pedir mis documentos
                </Link>
              )
            }
          >
            <p>Cuando un profesional de nuestro equipo apruebe tus documentos, aparecerán aquí listos para descargar.</p>
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {delivered.map((d) => (
              <li key={d.id} className="flex flex-col gap-3 rounded-3xl border-2 border-emerald-200 bg-white p-5 sm:flex-row sm:items-center">
                <CheckCircle2 className="size-10 shrink-0 text-emerald-700" aria-hidden />
                <div className="flex-1">
                  <p className="text-lg font-bold text-marino">{d.title}</p>
                  <p className="text-sm text-slate-600">
                    Firmado por un profesional habilitado · entregado el {formatDate(d.approvedAt)} · {fileKindLabel(d.mimeType)}
                  </p>
                </div>
                <a href={`/api/servicio/${d.id}`} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-esmeralda px-5 text-lg font-bold text-marino">
                  <Download className="size-6" aria-hidden /> Descargar {fileKindLabel(d.mimeType)}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
