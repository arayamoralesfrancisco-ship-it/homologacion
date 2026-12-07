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
  evidence: {
    versions: { id: string; version: number; fileName: string; sizeBytes: number; issuedAt: Date | null; expiresAt: Date | null; createdAt: Date }[];
  } | null;
};

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

const groups: { key: Applicability; title: string; hint: string }[] = [
  { key: "APLICA", title: "Debes cumplir", hint: "Estos requisitos corresponden a este caso." },
  { key: "REVISION", title: "Por confirmar", hint: "Falta un dato o lo debe confirmar un profesional." },
  { key: "NO_APLICA", title: "No corresponde", hint: "Según los datos entregados, no se exige." },
];

export function ChecklistView({
  items,
  canDecide,
  decideAction,
  canUpload = false,
  uploadAction,
  retireAction,
}: {
  items: Item[];
  canDecide: boolean;
  decideAction: Action;
  canUpload?: boolean;
  uploadAction?: Action;
  retireAction?: Action;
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
                  {i.applicability !== "NO_APLICA" && (
                    <EvidenceBlock item={i} canUpload={canUpload} uploadAction={uploadAction} retireAction={retireAction} />
                  )}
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

function EvidenceBlock({
  item,
  canUpload,
  uploadAction,
  retireAction,
}: {
  item: Item;
  canUpload: boolean;
  uploadAction?: Action;
  retireAction?: Action;
}) {
  const [current, ...older] = item.evidence?.versions ?? [];
  const expired = current?.expiresAt && current.expiresAt < new Date();
  return (
    <div className="rounded-xl border border-slate-200 p-3 text-sm">
      {current ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <a href={`/api/documentos/${current.id}`} target="_blank" rel="noopener" className="font-medium text-blue-700 underline">
              {current.fileName}
            </a>
            <div className="text-slate-500">
              Versión {current.version} · cargado el {formatDate(current.createdAt)} · {(current.sizeBytes / 1024).toFixed(0)} KB
              {current.expiresAt && (
                <span className={expired ? "font-medium text-red-700" : ""}>
                  {" "}
                  · {expired ? "Vencido el" : "Vence el"} {formatDate(current.expiresAt)}
                </span>
              )}
            </div>
          </div>
          <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800">Documento cargado</span>
        </div>
      ) : (
        <p className="font-medium text-slate-700">Falta este documento</p>
      )}
      {older.length > 0 && (
        <details className="mt-2 text-slate-500">
          <summary className="cursor-pointer">Versiones anteriores ({older.length})</summary>
          <ul className="mt-1 space-y-1">
            {older.map((v) => (
              <li key={v.id}>
                <a href={`/api/documentos/${v.id}`} target="_blank" rel="noopener" className="underline">
                  v{v.version} · {v.fileName}
                </a>{" "}
                · {formatDate(v.createdAt)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {canUpload && uploadAction && (
        <details className="mt-2" open={!current}>
          <summary className="cursor-pointer text-slate-600 underline">{current ? "Cargar una versión nueva" : "Cargar documento"}</summary>
          <ActionForm action={uploadAction} submitLabel="Cargar" pendingLabel="Cargando…" className="mt-3 space-y-3">
            <input type="hidden" name="itemId" value={item.id} />
            <Field label="Archivo" hint="PDF, JPG o PNG, hasta 4 MB. Desde el celular puedes tomar una foto.">
              <input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="mt-1 block w-full text-sm" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Fecha de emisión (opcional)">
                <input name="issuedAt" type="date" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </Field>
              <Field label="Fecha de vencimiento" hint="Solo si el documento vence.">
                <input name="expiresAt" type="date" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </Field>
            </div>
          </ActionForm>
        </details>
      )}
      {canUpload && retireAction && current && (
        <details className="mt-2">
          <summary className="cursor-pointer text-slate-500 underline">¿Lo cargaste por error?</summary>
          <ActionForm action={retireAction} submitLabel="Retirar documento" className="mt-3 space-y-3">
            <input type="hidden" name="versionId" value={current.id} />
            <Field label="Motivo" hint="No se borra: queda en el historial.">
              <input name="reason" required minLength={5} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </Field>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
