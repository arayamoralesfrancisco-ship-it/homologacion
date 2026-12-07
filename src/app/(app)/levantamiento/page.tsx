import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getIntake } from "@/server/intake";
import { getCompanyProfile } from "@/server/workers";
import { db } from "@/server/db";
import { formatDate } from "@/components/labels";
import { formatRut } from "@/lib/rut";
import { IntakeForm } from "./intake-form";

export default async function LevantamientoPage({ searchParams }: PageProps<"/levantamiento">) {
  const { ctx } = await requireAccess();
  const wanted = (await searchParams).org;
  const m = ctx.memberships.find((x) => x.organizationId === wanted) ?? ctx.memberships[0];
  if (!m) notFound();
  const [intake, org, profile] = await Promise.all([
    getIntake(ctx, m.organizationId),
    db.organization.findUniqueOrThrow({ where: { id: m.organizationId }, select: { legalName: true, rut: true } }),
    getCompanyProfile(ctx, m.organizationId).catch(() => null),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Levantamiento de información</h1>
        <p className="text-slate-600">
          Prevención de riesgos · {org.legalName}. Con estas respuestas nuestro equipo de prevención prepara la documentación que necesitan tú y tu mandante. Toma unos 10 minutos y puedes guardar y seguir después.
        </p>
        {ctx.memberships.length > 1 && (
          <p className="mt-2 text-sm">
            Empresa:{" "}
            {ctx.memberships.map((x) => (
              <a key={x.organizationId} href={`/levantamiento?org=${x.organizationId}`} className={`mr-3 underline ${x.organizationId === m.organizationId ? "font-semibold" : "text-blue-700"}`}>
                {x.legalName}
              </a>
            ))}
          </p>
        )}
      </div>
      {intake.submittedAt ? (
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
          <span aria-hidden>✓ </span>Enviado el {formatDate(intake.submittedAt)}. Puedes corregirlo y volver a enviarlo si algo cambió.
        </p>
      ) : intake.updatedAt ? (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Borrador guardado el {formatDate(intake.updatedAt)}. Aún no se envía.</p>
      ) : null}
      {intake.canEdit ? (
        <IntakeForm
          organizationId={m.organizationId}
          a={intake.answers}
          defaults={{ razonSocial: org.legalName, rut: formatRut(org.rut), rubro: profile?.economicActivity ?? "", trabajadores: profile?.dotacion ?? null }}
        />
      ) : (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Solo el administrador o el encargado de documentos de la empresa puede completar este formulario.
        </p>
      )}
    </div>
  );
}
