import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getAssignment, getChecklist } from "@/server/workers";
import { ChecklistView } from "@/components/checklist-view";
import { aiDecideAction, aiSuggestAction } from "../../ai-actions";
import { decideAction } from "../../checklist-actions";
import {
  retireEvidenceAction,
  reuseEvidenceAction,
  uploadEvidenceAction,
} from "../../evidence-actions";
import { listReuseCandidates } from "@/server/evidence";
import {
  habilitationAction,
  reviewAction,
  respondAction,
} from "../../review-actions";
import { getAssignmentCompliance } from "@/server/review";
import { HabilitationPanel } from "@/components/status";

export default async function AsignacionPage({
  params,
}: PageProps<"/asignaciones/[id]">) {
  const { id } = await params;
  const { ctx } = await requireAccess();
  const a = await getAssignment(ctx, id);
  if (!a) notFound();
  const [checklist, compliance, reuse] = await Promise.all([
    a.checklistId ? getChecklist(ctx, a.checklistId) : null,
    getAssignmentCompliance(ctx, a.id),
    listReuseCandidates(ctx, a.id),
  ]);
  const counts = { APLICA: 0, REVISION: 0, NO_APLICA: 0 };
  checklist?.items.forEach((i) => counts[i.applicability]++);

  return (
    <div className="space-y-6">
      <Link
        href={`/trabajadores/${a.worker.id}`}
        className="text-sm text-slate-500 hover:underline"
      >
        ← {a.worker.firstName} {a.worker.lastName}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Requisitos de ingreso</h1>
        <p className="text-slate-600">
          {a.worker.firstName} {a.worker.lastName} · {a.contract.title} (
          {a.contract.code}) · {a.contract.mandante.legalName}
          {a.site && <> · {a.site.name}</>}
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Esta lista vale solo para esta asignación: no se traslada a otros
          contratos o faenas.
          {checklist && (
            <>
              {" "}
              Basada en «{checklist.templateVersion.template.name}», versión{" "}
              {checklist.templateVersion.version}.
            </>
          )}
        </p>
      </div>
      {compliance && (
        <HabilitationPanel
          title={`Habilitación para ${a.contract.mandante.legalName}`}
          scope="ASIGNACION"
          subjectId={a.id}
          state={compliance.state}
          summary={compliance.summary}
          history={compliance.history}
          canDecide={compliance.canDecide}
          action={habilitationAction}
        />
      )}
      {checklist && (
        <>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">
              Debes cumplir: {counts.APLICA}
            </span>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">
              Por confirmar: {counts.REVISION}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
              No corresponde: {counts.NO_APLICA}
            </span>
          </div>
          <ChecklistView
            items={checklist.items}
            canDecide={a.canDecide}
            decideAction={decideAction}
            canUpload={checklist.canUpload}
            uploadAction={uploadEvidenceAction}
            retireAction={retireEvidenceAction}
            reviewAs={checklist.reviewAs}
            reviewAction={reviewAction}
            respondAction={respondAction}
            reuse={reuse}
            reuseAction={reuseEvidenceAction}
            ai={
              checklist.aiEnabled
                ? { suggest: aiSuggestAction, decide: aiDecideAction }
                : undefined
            }
          />
        </>
      )}
    </div>
  );
}
