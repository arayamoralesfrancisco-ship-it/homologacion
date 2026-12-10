import { redirect } from "next/navigation";
import Link from "next/link";
import { Building2, FilePlus2, FolderOpen, HardHat } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { getOverview } from "@/server/overview";
import { listRequests, professionalRoleOf } from "@/server/service";
import { formatDate } from "@/components/labels";
import { RequestTracker } from "@/components/ui/request-tracker";
import { ProfessionalCard } from "@/components/ui/professional-card";
import { getProfessional } from "@/server/professional";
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
  // Contadores técnicos (requisitos por confirmar, documentos por cargar) los resuelve el prevencionista: el cliente no los ve aquí.
  const [requests, pro] = await Promise.all([listRequests(ctx), getProfessional()]);
  const open = requests.filter((r) => r.status !== "ENTREGADA");
  const isAdmin = ctx.memberships.some((m) => m.role === "ORG_ADMIN");
  const isMandante = ctx.memberships.some((m) => m.kind === "MANDANTE");

  return (
    <div className="space-y-10">
      {welcome && (
        <Alert tone="ok" title="¡Tu cuenta está lista!">
          Empieza pidiendo tus documentos: te haremos unas preguntas simples y tu prevencionista preparará lo que te falta.
        </Alert>
      )}
      <header className="space-y-2">
        <p className="text-lg font-semibold text-slate-600">
          Hola, {firstName} · {ctx.memberships.map((m) => m.legalName).join(" · ")}
        </p>
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-marino sm:text-5xl">¿Qué necesitas hoy?</h1>
      </header>

      {isAdmin && (
        <BigTile
          href="/solicitudes/nueva"
          icon={FilePlus2}
          palette="esmeralda"
          title={isMandante ? "Pedir mis documentos" : "Pedir mi carpeta de arranque"}
          description={
            isMandante
              ? "Responde unas preguntas simples y tu prevencionista prepara lo que te falta."
              : "Los documentos de prevención que te pide el mandante para entrar a trabajar. Respondes unas preguntas y tu prevencionista los prepara y firma."
          }
        />
      )}

      {open.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-extrabold text-marino">Lo que estamos preparando</h2>
          <ul className="space-y-3">
            {open.slice(0, 3).map((r) => (
              <li key={r.id}>
                <Link href={`/solicitudes/${r.id}`} className="block space-y-4 rounded-3xl border-2 border-borde bg-white p-5 hover:border-marino/30">
                  <p className="text-lg font-bold text-marino">
                    «{r.need}» <span className="text-sm font-normal text-slate-500">· {formatDate(r.createdAt)}</span>
                  </p>
                  <RequestTracker status={r.status} ready={r.documents.filter((d) => d.status === "ENTREGADO").length} total={r.documents.length} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pro && requests.length > 0 && <ProfessionalCard p={pro} />}

      <ul className="grid gap-4 lg:grid-cols-2">
        <li>
          <BigTile href="/documentos" icon={FolderOpen} palette="blanco" title="Mis documentos" description="Descarga los documentos que tu prevencionista ya firmó." />
        </li>
        {isMandante && (
          <li>
            <BigTile href="/contratos" icon={HardHat} palette="cielo" title="Mis faenas y contratistas" description="Tus faenas y las empresas que trabajan contigo." />
          </li>
        )}
      </ul>

      {todo.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-2xl font-extrabold text-marino">Tienes cosas por revisar</h2>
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
