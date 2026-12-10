import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, FolderOpen, ScanSearch, Users } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { kindLabel } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, SoonTag } from "@/components/ui/cards";

export const metadata: Metadata = { title: "Documentos y expedientes · Homologa Prevención" };

type Entry = { href: string; title: string; text: string; icon: typeof FileText };

export default async function DocumentosHubPage() {
  const { ctx } = await requireAccess();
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
            ? `Todo lo documental de ${ctx.memberships.map((m) => `${m.legalName} (${kindLabel[m.kind]})`).join(", ")}.`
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

      <section aria-labelledby="expediente" className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 id="expediente" className="text-lg font-semibold text-marino">
            Expediente de Homologa Prevención
          </h2>
          <SoonTag />
        </div>
        <EmptyState icon={FolderOpen} title="Aún no hay documentos elaborados por nuestro equipo">
          <p>
            Cuando puedas enviarnos solicitudes, aquí recibirás los documentos que elaboremos para tu organización, ya revisados por un prevencionista o
            abogado según corresponda.
          </p>
          <p>De cada documento verás su versión, quién lo revisó, la normativa considerada y cuándo se entregó.</p>
        </EmptyState>
      </section>
    </div>
  );
}
