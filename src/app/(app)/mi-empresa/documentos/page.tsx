import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { ensureCompanyBook, getChecklist } from "@/server/workers";
import { db } from "@/server/db";
import { ChecklistView } from "@/components/checklist-view";
import { aiDecideAction, aiSuggestAction } from "../../ai-actions";
import { decideAction } from "../../checklist-actions";
import {
  retireEvidenceAction,
  uploadEvidenceAction,
} from "../../evidence-actions";
import { reviewAction, respondAction } from "../../review-actions";

export default async function DocumentosPage({
  searchParams,
}: PageProps<"/mi-empresa/documentos">) {
  const { ctx } = await requireAccess();
  const orgParam = (await searchParams).org;
  const m =
    ctx.memberships.find((x) => x.organizationId === orgParam) ??
    (orgParam ? undefined : ctx.memberships[0]);
  let checklistId: string | null = null;
  if (m) {
    checklistId = await ensureCompanyBook(ctx, m.organizationId);
  } else if (
    typeof orgParam === "string" &&
    /^[0-9a-f-]{36}$/i.test(orgParam)
  ) {
    // Mandante revisando el libro de una contratista: getChecklist exige que esta lo haya autorizado.
    checklistId =
      (
        await db.checklist.findFirst({
          where: { kind: "LIBRO_EMPRESA", organizationId: orgParam },
          select: { id: true },
        })
      )?.id ?? null;
  }
  const checklist = checklistId ? await getChecklist(ctx, checklistId) : null;
  if (!checklist) notFound();
  const orgName =
    m?.legalName ??
    (
      await db.organization.findUnique({
        where: { id: checklist.organizationId },
        select: { legalName: true },
      })
    )?.legalName;
  const canDecide =
    !!m && (m.role === "ORG_ADMIN" || m.role === "ENCARGADO_DOCUMENTAL");

  return (
    <div className="space-y-6">
      <Link
        href="/mi-empresa"
        className="text-sm text-slate-500 hover:underline"
      >
        ← {m ? "Mi organización" : "Empresas vinculadas"}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">
          Documentos legales de la empresa
        </h1>
        <p className="text-slate-600">{orgName}</p>
        {!m && checklist.reviewAs.length > 0 && (
          <p className="mt-2 text-sm text-slate-700">
            Revisa cada documento cargado: apruébalo o explica qué debe corregir
            la empresa.
          </p>
        )}
        <p className="mt-2 text-sm text-slate-500">
          Calculado con los datos de tu empresa. Si falta información, el
          documento queda «por confirmar». Basado en «
          {checklist.templateVersion.template.name}», versión{" "}
          {checklist.templateVersion.version}.
        </p>
      </div>
      <ChecklistView
        items={checklist.items}
        canDecide={canDecide}
        decideAction={decideAction}
        canUpload={checklist.canUpload}
        uploadAction={uploadEvidenceAction}
        retireAction={retireEvidenceAction}
        reviewAs={checklist.reviewAs}
        reviewAction={reviewAction}
        respondAction={respondAction}
        ai={
          checklist.aiEnabled
            ? { suggest: aiSuggestAction, decide: aiDecideAction }
            : undefined
        }
      />
    </div>
  );
}
