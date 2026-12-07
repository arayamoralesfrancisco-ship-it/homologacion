import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { ensureCompanyBook, getChecklist } from "@/server/workers";
import { ChecklistView } from "@/components/checklist-view";
import { decideAction } from "../../checklist-actions";

export default async function DocumentosPage({ searchParams }: PageProps<"/mi-empresa/documentos">) {
  const { ctx } = await requireAccess();
  const orgParam = (await searchParams).org;
  const m = ctx.memberships.find((x) => x.organizationId === orgParam) ?? ctx.memberships[0];
  if (!m) notFound();
  const checklist = await getChecklist(ctx, await ensureCompanyBook(ctx, m.organizationId));
  if (!checklist) notFound();
  const canDecide = m.role === "ORG_ADMIN" || m.role === "ENCARGADO_DOCUMENTAL";

  return (
    <div className="space-y-6">
      <Link href="/mi-empresa" className="text-sm text-slate-500 hover:underline">
        ← Mi empresa
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Documentos legales de la empresa</h1>
        <p className="text-slate-600">{m.legalName}</p>
        <p className="mt-2 text-sm text-slate-500">
          Calculado con los datos de tu empresa. Si falta información, el documento queda «por confirmar». Basado en «
          {checklist.templateVersion.template.name}», versión {checklist.templateVersion.version}.
        </p>
      </div>
      <ChecklistView items={checklist.items} canDecide={canDecide} decideAction={decideAction} />
    </div>
  );
}
