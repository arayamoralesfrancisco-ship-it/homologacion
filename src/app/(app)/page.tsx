import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { getOverview } from "@/server/overview";
import { getIntake } from "@/server/intake";
import { kindLabel, roleLabel } from "@/components/labels";

export default async function InicioPage() {
  const { user, ctx } = await requireAccess();
  const firstName = user.name.split(" ")[0];
  if (ctx.memberships.length === 0) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Hola, {firstName}</h1>
        <p className="text-slate-600">
          Tu cuenta aún no está asociada a ninguna empresa. Pide a un
          administrador que te agregue.
        </p>
      </div>
    );
  }
  const [o, intake] = await Promise.all([
    getOverview(ctx),
    getIntake(ctx, ctx.memberships[0].organizationId),
  ]);
  const tasks: {
    n: number;
    label: string;
    href: string;
    tone: "red" | "amber" | "sky";
  }[] = [];
  if (o.isReviewer) {
    tasks.push({
      n: o.inbox.length,
      label: "documentos por revisar",
      href: "/pendientes#revisar",
      tone: "sky",
    });
    tasks.push({
      n: o.listasParaHabilitar.length,
      label: "trabajadores con todo aprobado, esperando tu autorización",
      href: "/pendientes#habilitar",
      tone: "sky",
    });
  }
  tasks.push({
    n: o.requierenRevision.length,
    label: "trabajadores autorizados que debes volver a revisar",
    href: "/pendientes#requieren-revision",
    tone: "amber",
  });
  if (o.isContratista) {
    tasks.push({
      n: o.observations.length,
      label: "documentos que te pidieron corregir",
      href: "/pendientes#corregir",
      tone: "red",
    });
    tasks.push({
      n: o.documentosFaltantes,
      label: "documentos por subir",
      href: "/pendientes#faltantes",
      tone: "amber",
    });
    tasks.push({
      n: o.porConfirmar,
      label: "documentos donde debes indicar si te corresponden",
      href: "/pendientes#faltantes",
      tone: "amber",
    });
  }
  tasks.push({
    n: o.vencidos.length,
    label: "documentos vencidos",
    href: "/pendientes#vencimientos",
    tone: "red",
  });
  tasks.push({
    n: o.porVencer.length,
    label: "documentos vencen en los próximos 30 días",
    href: "/pendientes#vencimientos",
    tone: "amber",
  });
  const todo = tasks.filter((t) => t.n > 0);
  const intakePending = intake.canEdit && !intake.submittedAt;
  const toneCls = {
    red: "border-red-200 bg-red-50 text-red-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    sky: "border-sky-200 bg-sky-50 text-sky-900",
  };

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold">Hola, {firstName}</h1>
        <p className="mt-1 text-slate-600">
          {ctx.memberships
            .map(
              (m) =>
                `${m.legalName} (${kindLabel[m.kind]} · ${roleLabel[m.role]})`,
            )
            .join(" · ")}
        </p>
      </section>

      {intakePending && (
        <Link
          href="/levantamiento"
          className="block rounded-2xl border-2 border-slate-900 bg-white p-5 hover:shadow-sm"
        >
          <span className="text-lg font-semibold">
            Primer paso: completa el levantamiento de información
          </span>
          <span className="mt-1 block text-slate-600">
            10 preguntas sobre tu empresa para que el equipo de prevención
            prepare tu documentación. {intake.updatedAt ? "Tienes un borrador guardado." : "Toma unos 10 minutos."}
          </span>
        </Link>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Lo que tienes que hacer</h2>
        {todo.length === 0 ? (
          <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
            <span aria-hidden>✓ </span>Todo al día. No tienes tareas pendientes.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {todo.map((t) => (
              <li key={t.label}>
                <Link
                  href={t.href}
                  className={`flex items-center gap-3 rounded-2xl border p-4 hover:shadow-sm ${toneCls[t.tone]}`}
                >
                  <span className="text-3xl font-semibold">{t.n}</span>
                  <span>{t.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Resumen</h2>
        <p className="mt-1 text-slate-700">
          {o.asignacionesActivas === 0 ? (
            o.isContratista ? (
              "Todavía no tienes trabajadores asignados a un contrato."
            ) : (
              "Tus contratistas todavía no tienen trabajadores asignados."
            )
          ) : (
            <>
              <strong>{o.habilitados}</strong> de{" "}
              <strong>{o.asignacionesActivas}</strong> trabajadores ya están
              autorizados para entrar a faena.
            </>
          )}
        </p>
      </section>

      <section className="flex flex-wrap gap-2 text-sm">
        {o.isContratista && (
          <>
            <Link
              href="/mi-empresa/documentos"
              className="rounded-lg bg-slate-900 px-4 py-2.5 text-white"
            >
              Subir documentos de la empresa
            </Link>
            <Link
              href="/trabajadores/nuevo"
              className="rounded-lg border border-slate-300 px-4 py-2.5"
            >
              Agregar un trabajador
            </Link>
          </>
        )}
        {o.isReviewer && (
          <Link
            href="/pendientes"
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-white"
          >
            Revisar documentos
          </Link>
        )}
      </section>
    </div>
  );
}
