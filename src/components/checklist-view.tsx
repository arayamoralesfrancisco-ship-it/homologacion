import type { Applicability } from "@/generated/prisma/client";
import { OutcomeBadge } from "./outcome";
import { ActionForm, type FormState } from "./action-form";
import { Field, Select } from "./fields";
import { formatDate } from "./labels";

type Item = {
  id: string;
  applicability: Applicability;
  computedApplicability: Applicability;
  computedExplanation: string;
  manualApplicability: Applicability | null;
  origin: string;
  requirementVersion: {
    originalText: string;
    explanatoryText: string | null;
    expectedEvidence: string | null;
    legalReference: string | null;
    requirement: { code: string };
  };
  decisions: { reason: string; createdAt: Date; outcome: Applicability | null }[];
};

const groups: { key: Applicability; title: string; hint: string }[] = [
  { key: "APLICA", title: "Debes cumplir", hint: "Estos requisitos corresponden a este caso." },
  { key: "REVISION", title: "Por confirmar", hint: "Falta un dato o lo debe confirmar un profesional." },
  { key: "NO_APLICA", title: "No corresponde", hint: "Según los datos entregados, no se exige." },
];

export function ChecklistView({
  items,
  canDecide,
  decideAction,
}: {
  items: Item[];
  canDecide: boolean;
  decideAction: (state: FormState, formData: FormData) => Promise<FormState>;
}) {
  return (
    <div className="space-y-6">
      {groups.map((g) => {
        const list = items.filter((i) => i.applicability === g.key);
        if (!list.length) return null;
        return (
          <section key={g.key} className="rounded-2xl border border-slate-200 bg-white">
            <header className="border-b border-slate-200 px-5 py-3">
              <h2 className="font-semibold">
                {g.title} <span className="font-normal text-slate-500">· {list.length}</span>
              </h2>
              <p className="text-sm text-slate-500">{g.hint}</p>
            </header>
            <ul className="divide-y divide-slate-100">
              {list.map((i) => (
                <li key={i.id} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{i.requirementVersion.explanatoryText ?? i.requirementVersion.originalText}</div>
                      {i.requirementVersion.expectedEvidence && (
                        <div className="text-sm text-slate-600">Documento de respaldo: {i.requirementVersion.expectedEvidence}</div>
                      )}
                      <div className="text-xs text-slate-400">
                        {i.requirementVersion.requirement.code}
                        {i.requirementVersion.legalReference && <> · {i.requirementVersion.legalReference}</>}
                        {i.origin === "MANDANTE" && <> · Exigencia de la mandante</>}
                      </div>
                    </div>
                    <OutcomeBadge outcome={i.applicability} />
                  </div>
                  <p className="text-sm text-slate-500">
                    {i.manualApplicability ? (
                      <>
                        Decidido manualmente: «{i.decisions[0]?.reason}» ({formatDate(i.decisions[0]?.createdAt)}). Cálculo automático:{" "}
                        {i.computedExplanation}
                      </>
                    ) : (
                      i.computedExplanation
                    )}
                  </p>
                  {canDecide && (
                    <details className="text-sm">
                      <summary className="cursor-pointer text-slate-600 underline">¿Este requisito corresponde a este caso?</summary>
                      <ActionForm action={decideAction} submitLabel="Guardar decisión" className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4">
                        <input type="hidden" name="itemId" value={i.id} />
                        <Field label="Decisión">
                          <Select name="outcome" defaultValue={i.manualApplicability ?? ""} required>
                            <option value="NO_APLICA">No corresponde</option>
                            <option value="APLICA">Sí corresponde</option>
                            <option value="REVISION">Dejar por confirmar</option>
                            {i.manualApplicability && <option value="AUTO">Volver al cálculo automático</option>}
                          </Select>
                        </Field>
                        <Field label="Motivo" hint="Obligatorio. Queda registrado con tu nombre y la fecha.">
                          <textarea name="reason" required minLength={10} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                        </Field>
                      </ActionForm>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
