import { redirect } from "next/navigation";
import Link from "next/link";
import { Building2, FilePlus2, FolderOpen } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { listRequests, professionalRoleOf } from "@/server/service";
import { formatDate } from "@/components/labels";
import { RequestTracker } from "@/components/ui/request-tracker";
import { ProfessionalCard } from "@/components/ui/professional-card";
import { getProfessional } from "@/server/professional";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/cards";
import { BigTile } from "@/components/ui/big-tile";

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
  const [requests, pro] = await Promise.all([listRequests(ctx), getProfessional()]);
  const open = requests.filter((r) => r.status !== "ENTREGADA");
  const isAdmin = ctx.memberships.some((m) => m.role === "ORG_ADMIN");
  // El cliente solo responde preguntas: si aún no pide nada, parte directo en ellas.
  if (isAdmin && requests.length === 0) redirect(welcome ? "/solicitudes/nueva?bienvenida=1" : "/solicitudes/nueva");

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <p className="text-lg font-semibold text-slate-600">
          Hola, {firstName} · {ctx.memberships.map((m) => m.legalName).join(" · ")}
        </p>
        <h1 className="text-4xl leading-tight font-extrabold tracking-tight text-marino sm:text-5xl">Tus documentos</h1>
      </header>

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
        {isAdmin && (
          <li>
            <BigTile href="/solicitudes/nueva" icon={FilePlus2} palette="blanco" title="Pedir otros documentos" description="Respondes unas preguntas y tu prevencionista los crea." />
          </li>
        )}
      </ul>
    </div>
  );
}
