import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { db } from "@/server/db";
import { EmptyState } from "@/components/ui/cards";
import { Alert } from "@/components/ui/alert";
import { RequestWizard } from "./wizard";

export const metadata: Metadata = { title: "Pedir documentos · Homologa Prevención" };

export default async function NuevaSolicitudPage({ searchParams }: PageProps<"/solicitudes/nueva">) {
  const { ctx } = await requireAccess();
  const m = ctx.memberships.find((x) => x.role === "ORG_ADMIN");
  if (!m)
    return (
      <EmptyState icon={Building2} title="Solo el administrador de tu empresa puede pedir documentos">
        <p>Pídele que entre a la app y toque «Pedir documentos».</p>
      </EmptyState>
    );
  const p = await db.companyProfile.findUnique({ where: { organizationId: m.organizationId } });
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {(await searchParams).bienvenida === "1" && (
        <Alert tone="ok" title="¡Tu cuenta está lista!">
          Responde estas preguntas y nosotros creamos todos tus documentos. No necesitas tener nada preparado.
        </Alert>
      )}
      <RequestWizard
        organizationId={m.organizationId}
        type={m.kind === "MANDANTE" ? "mandante" : m.isSubcontractor ? "subcontratista" : "contratista"}
        profile={{
          economicActivity: p?.economicActivity ?? null,
          dotacion: p?.dotacion ?? null,
          mutual: p?.mutual ?? null,
          dependientes: p?.tieneTrabajadoresDependientes,
          epp: p?.entregaEpp,
          quimicos: p?.usaSustanciasQuimicas,
          exposiciones: p?.tieneExposiciones,
          licencias: p?.cargosRequierenLicencias,
          procedimientos: p?.tareasConProcedimiento,
        }}
      />
    </div>
  );
}
