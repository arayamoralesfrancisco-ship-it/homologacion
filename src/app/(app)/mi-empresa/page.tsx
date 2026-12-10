import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/ui/cards";
import { PageHeader } from "@/components/ui/page-header";
import { requireAccess } from "@/server/auth/current";
import { getCompanyProfile } from "@/server/workers";
import { listMyOrganizations } from "@/server/access";
import { orgTypeLabel, roleLabel } from "@/components/labels";
import { ProfileForm } from "./profile-form";

export default async function MiEmpresaPage() {
  const { ctx } = await requireAccess();
  const orgs = await listMyOrganizations(ctx);
  const profiles = Object.fromEntries(await Promise.all(orgs.map(async (o) => [o.id, await getCompanyProfile(ctx, o.id)] as const)));

  return (
    <div className="space-y-8">
      <PageHeader title="Mi empresa" description="Los datos de tu empresa. Con ellos tu prevencionista prepara tus documentos." />

      {orgs.length === 0 && (
        <EmptyState icon={Building2} title="Tu cuenta aún no está asociada a una empresa">
          <p>Cuando un administrador te invite, aquí verás los datos de tu empresa.</p>
        </EmptyState>
      )}

      {orgs.map((org) => {
        const role = ctx.memberships.find((m) => m.organizationId === org.id)?.role;
        return (
          <section key={org.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-lg font-semibold">{org.legalName}</h2>
              <p className="text-sm text-slate-500">
                RUT {org.rut} · {orgTypeLabel(org)}
                {role ? ` · Tu rol: ${roleLabel[role]}` : ""}
              </p>
            </div>
            {role === "ORG_ADMIN" && (
              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className="font-medium">Datos de la empresa</h3>
                <p className="mt-1 mb-4 text-sm text-slate-500">Lo que no sepas, déjalo en «No sé todavía».</p>
                <ProfileForm organizationId={org.id} profile={profiles[org.id]} />
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
