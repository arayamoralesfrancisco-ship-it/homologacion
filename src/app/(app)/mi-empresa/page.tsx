import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { getCompanyProfile } from "@/server/workers";
import { ProfileForm } from "./profile-form";
import { listCounterparties, listMyOrganizations, listSites } from "@/server/access";
import { kindLabel, relationshipStatusLabel, roleLabel } from "@/components/labels";

export default async function MiEmpresaPage() {
  const { ctx } = await requireAccess();
  const [orgs, counterparties, sites] = await Promise.all([
    listMyOrganizations(ctx),
    listCounterparties(ctx),
    listSites(ctx),
  ]);
  const profiles = Object.fromEntries(await Promise.all(orgs.map(async (o) => [o.id, await getCompanyProfile(ctx, o.id)] as const)));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Mi empresa</h1>

      {orgs.map((org) => {
        const role = ctx.memberships.find((m) => m.organizationId === org.id)?.role;
        const links = counterparties.filter((c) => c.myOrganizationId === org.id);
        return (
          <section key={org.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-lg font-semibold">{org.legalName}</h2>
              <p className="text-sm text-slate-500">
                RUT {org.rut} · {kindLabel[org.kind]}
                {role ? ` · Tu rol: ${roleLabel[role]}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/mi-empresa/documentos?org=${org.id}`} className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white">
                Documentos legales de la empresa
              </Link>
            </div>
            {role === "ORG_ADMIN" ? (
              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className="font-medium">Datos de la empresa</h3>
                <p className="mt-1 mb-4 text-sm text-slate-500">
                  Con estos datos calculamos qué documentos corresponden a tu empresa. Lo que no sepas, déjalo en «No sé todavía».
                </p>
                <ProfileForm organizationId={org.id} profile={profiles[org.id]} />
              </div>
            ) : null}
            <div>
              <h3 className="text-sm font-medium text-slate-700">
                {org.kind === "MANDANTE" ? "Contratistas vinculadas" : "Mandantes con las que trabajas"}
              </h3>
              {links.length === 0 ? (
                <p className="mt-1 text-sm text-slate-600">Sin vínculos todavía.</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {links.map((l) => (
                    <li key={l.relationshipId}>
                      {l.organization.legalName}
                      <span className="text-slate-500">
                        {" "}
                        · RUT {l.organization.rut} · {relationshipStatusLabel[l.status]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      })}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Faenas</h2>
        {sites.length === 0 ? (
          <p className="mt-1 text-sm text-slate-600">No hay faenas visibles para tu empresa.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {sites.map((s) => (
              <li key={s.id}>
                {s.name}
                <span className="text-slate-500">
                  {" "}
                  · {s.mandante.legalName} · {[s.commune, s.region].filter(Boolean).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
