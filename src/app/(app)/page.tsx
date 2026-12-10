import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { getOverview } from "@/server/overview";
import { Building2, ClipboardList } from "lucide-react";
import { kindLabel, roleLabel } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { Alert } from "@/components/ui/alert";
import { Card, EmptyState, NextStepCard, SoonTag, SummaryCard } from "@/components/ui/cards";
import { buttonClass } from "@/components/ui/button";
import type { Tone } from "@/components/ui/status-pill";

export default async function InicioPage() {
  const { user, ctx } = await requireAccess();
  const firstName = user.name.split(" ")[0];
  if (ctx.memberships.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={`Hola, ${firstName}`} />
        <EmptyState icon={Building2} title="Tu cuenta aún no está asociada a una organización">
          <p>Pide al administrador de tu organización que te invite. Cuando te agregue, aquí verás tus tareas y documentos.</p>
        </EmptyState>
      </div>
    );
  }
  const o = await getOverview(ctx);
  const tasks: {
    n: number;
    label: string;
    href: string;
    tone: Tone;
    cta: string;
  }[] = [];
  if (o.isReviewer) {
    tasks.push({
      n: o.inbox.length,
      label: "documentos por revisar",
      href: "/pendientes#revisar",
      tone: "info",
      cta: "Revisar documentos",
    });
    tasks.push({
      n: o.listasParaHabilitar.length,
      label: "trabajadores listos para habilitar",
      href: "/pendientes#habilitar",
      tone: "info",
      cta: "Ver trabajadores",
    });
  }
  tasks.push({
    n: o.requierenRevision.length,
    label: "habilitaciones que requieren revisión",
    href: "/pendientes#requieren-revision",
    tone: "warn",
    cta: "Ver habilitaciones",
  });
  if (o.isContratista) {
    tasks.push({
      n: o.observations.length,
      label: "documentos para corregir",
      href: "/pendientes#corregir",
      tone: "danger",
      cta: "Corregir documentos",
    });
    tasks.push({
      n: o.documentosFaltantes,
      label: "documentos por cargar",
      href: "/pendientes#faltantes",
      tone: "warn",
      cta: "Cargar documentos",
    });
    tasks.push({
      n: o.porConfirmar,
      label: "requisitos por confirmar si corresponden",
      href: "/pendientes#faltantes",
      tone: "warn",
      cta: "Confirmar requisitos",
    });
  }
  tasks.push({
    n: o.vencidos.length,
    label: "documentos vencidos",
    href: "/pendientes#vencimientos",
    tone: "danger",
    cta: "Ver vencimientos",
  });
  tasks.push({
    n: o.porVencer.length,
    label: "documentos vencen en los próximos 30 días",
    href: "/pendientes#vencimientos",
    tone: "warn",
    cta: "Ver vencimientos",
  });
  const todo = tasks.filter((t) => t.n > 0);
  const [next, ...rest] = todo;

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Hola, ${firstName}`}
        description={ctx.memberships.map((m) => `${m.legalName} (${kindLabel[m.kind]} · ${roleLabel[m.role]})`).join(" · ")}
      />

      {next ? (
        <NextStepCard
          title={`Tienes ${next.n} ${next.label}`}
          description="Es lo más urgente de tu lista. Al resolverlo, aquí aparecerá lo siguiente."
          href={next.href}
          cta={next.cta}
        />
      ) : (
        <Alert tone="ok" title="Todo al día">
          No tienes tareas pendientes en este momento.
        </Alert>
      )}

      {rest.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-marino">También pendiente</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {rest.map((t) => (
              <li key={t.label}>
                <SummaryCard value={t.n} label={t.label} href={t.href} tone={t.tone} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-marino">Trabajadores habilitados</h2>
          <p className="mt-1 text-slate-700">
            {o.asignacionesActivas === 0 ? (
              "Aún no hay trabajadores asignados a faenas o servicios."
            ) : (
              <>
                <strong className="tabular">{o.habilitados}</strong> de <strong className="tabular">{o.asignacionesActivas}</strong> asignaciones activas están
                habilitadas.
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">Cuenta cada trabajador una vez por faena o servicio donde está asignado.</p>
        </Card>
        <Card>
          <div className="flex items-center gap-2">
            <ClipboardList className="size-5 text-marino" aria-hidden />
            <h2 className="font-semibold text-marino">Solicitudes a Homologa Prevención</h2>
            <SoonTag />
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Pronto podrás contarnos qué necesitas resolver y nuestro equipo elaborará y revisará tus documentos.{" "}
            <Link href="/solicitudes" className="font-medium text-marino underline">
              Ver cómo funcionará
            </Link>
          </p>
        </Card>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-marino">Accesos directos</h2>
        <div className="flex flex-wrap gap-2">
          {o.isContratista && (
            <Link href="/trabajadores/nuevo" className={buttonClass.primary}>
              Registrar trabajador
            </Link>
          )}
          <Link href="/documentos" className={buttonClass.secondary}>
            Documentos y expedientes
          </Link>
          <Link href="/contratos" className={buttonClass.secondary}>
            Faenas y servicios
          </Link>
          <Link href="/informes" className={buttonClass.secondary}>
            Descargar informes
          </Link>
        </div>
      </section>
    </div>
  );
}
