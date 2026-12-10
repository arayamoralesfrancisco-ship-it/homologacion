import { redirect } from "next/navigation";
import { Building2, ClipboardList, FilePlus2, FolderOpen, HardHat, Users } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { getOverview } from "@/server/overview";
import { listRequests, professionalRoleOf } from "@/server/service";
import { orgTypeLabel, roleLabel } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { Alert } from "@/components/ui/alert";
import { EmptyState, SummaryCard } from "@/components/ui/cards";
import { BigTile } from "@/components/ui/big-tile";
import type { Tone } from "@/components/ui/status-pill";

export default async function InicioPage({ searchParams }: PageProps<"/">) {
  const { user, ctx } = await requireAccess();
  // El equipo de Homologa Prevención parte en su bandeja de trabajo.
  if (ctx.memberships.length === 0 && (await professionalRoleOf(user.id))) redirect("/equipo");
  const firstName = user.name.split(" ")[0];
  const welcome = (await searchParams).bienvenida === "1";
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
  const requests = await listRequests(ctx);
  const inProgress = requests.filter((r) => r.status !== "ENTREGADA").length;
  const isAdmin = ctx.memberships.some((m) => m.role === "ORG_ADMIN");

  return (
    <div className="space-y-10">
      {welcome && (
        <Alert tone="ok" title="¡Tu cuenta está lista!">
          Empieza pidiendo tus documentos: te haremos unas preguntas simples y nuestro equipo preparará lo que te falta.
        </Alert>
      )}
      <header className="space-y-2">
        <p className="text-lg font-semibold text-slate-600">
          Hola, {firstName} · {ctx.memberships.map((m) => `${m.legalName} (${orgTypeLabel(m)} · ${roleLabel[m.role]})`).join(" · ")}
        </p>
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-marino sm:text-5xl">¿Qué necesitas hoy?</h1>
      </header>

      <ul className="grid gap-4 lg:grid-cols-2">
        {isAdmin && (
          <li>
            <BigTile
              href="/solicitudes/nueva"
              icon={FilePlus2}
              palette="esmeralda"
              title="Pedir mis documentos"
              description="Responde unas preguntas simples y te preparamos los documentos que te faltan."
            />
          </li>
        )}
        <li>
          <BigTile
            href="/solicitudes"
            icon={ClipboardList}
            palette="marino"
            title="Mis solicitudes"
            description={inProgress ? `${inProgress} en curso. Revisa cómo van.` : "Revisa el estado de lo que nos pediste."}
          />
        </li>
        <li>
          <BigTile href="/documentos" icon={FolderOpen} palette="blanco" title="Mis documentos" description="Descarga los documentos que ya te entregamos." />
        </li>
        <li>
          {o.isContratista ? (
            <BigTile href="/trabajadores" icon={Users} palette="cielo" title="Mis trabajadores" description="Registra a tu personal y su carpeta de ingreso." />
          ) : (
            <BigTile href="/contratos" icon={HardHat} palette="cielo" title="Mis faenas y contratistas" description="Tus faenas, servicios y empresas que trabajan contigo." />
          )}
        </li>
      </ul>

      {todo.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-extrabold text-marino">Tienes cosas pendientes</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {todo.map((t) => (
              <li key={t.label}>
                <SummaryCard value={t.n} label={t.label} href={t.href} tone={t.tone} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
