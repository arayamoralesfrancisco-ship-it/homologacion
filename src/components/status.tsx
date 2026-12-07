import { habilitationLabel, itemStatusLabel, formatDate } from "./labels";
import { ActionForm, type FormState } from "./action-form";
import { Field, Select } from "./fields";

type ItemStatus = keyof typeof itemStatusLabel;
type Hab = keyof typeof habilitationLabel;

// El estado se reconoce por texto e ícono, no solo por color.
const itemStyle: Record<ItemStatus, [string, string]> = {
  NO_CORRESPONDE: ["–", "bg-slate-100 text-slate-600"],
  POR_CONFIRMAR: ["?", "bg-amber-50 text-amber-800"],
  FALTA: ["○", "bg-slate-100 text-slate-800"],
  VENCIDO: ["!", "bg-red-50 text-red-800"],
  EN_REVISION: ["…", "bg-sky-50 text-sky-800"],
  APROBADO: ["✓", "bg-emerald-50 text-emerald-800"],
  OBSERVADO: ["!", "bg-amber-50 text-amber-900"],
  RECHAZADO: ["✕", "bg-red-50 text-red-800"],
};

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  const [icon, cls] = itemStyle[status];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${cls}`}>
      <span aria-hidden>{icon}</span>
      {itemStatusLabel[status]}
    </span>
  );
}

const habStyle: Record<Hab, [string, string]> = {
  HABILITADO: ["✓", "bg-emerald-50 text-emerald-800 border-emerald-200"],
  NO_HABILITADO: ["✕", "bg-red-50 text-red-800 border-red-200"],
  SIN_DECISION: ["○", "bg-slate-50 text-slate-700 border-slate-200"],
  REQUIERE_REVISION: ["!", "bg-amber-50 text-amber-900 border-amber-200"],
};

export function HabilitationBadge({ state }: { state: Hab }) {
  const [icon, cls] = habStyle[state];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${cls}`}>
      <span aria-hidden>{icon}</span>
      {habilitationLabel[state]}
    </span>
  );
}

type Summary = Record<ItemStatus, number> & { total: number; complete: boolean };

const summaryOrder: ItemStatus[] = ["APROBADO", "EN_REVISION", "OBSERVADO", "RECHAZADO", "VENCIDO", "FALTA", "POR_CONFIRMAR"];

export function SummaryChips({ summary }: { summary: Summary }) {
  return (
    <ul className="flex flex-wrap gap-2 text-sm">
      {summaryOrder
        .filter((k) => summary[k] > 0)
        .map((k) => (
          <li key={k} className="flex items-center gap-1">
            <ItemStatusBadge status={k} /> <span className="text-slate-600">{summary[k]}</span>
          </li>
        ))}
    </ul>
  );
}

type Decision = { id: string; outcome: "HABILITADO" | "NO_HABILITADO"; reason: string; createdAt: Date };

/** Panel de habilitación (trabajador) u homologación (empresa). El pago no interviene. */
export function HabilitationPanel({
  title,
  scope,
  subjectId,
  state,
  summary,
  history,
  canDecide,
  action,
  blockedHint,
}: {
  title: string;
  scope: "ASIGNACION" | "EMPRESA";
  subjectId: string;
  state: Hab;
  summary: Summary;
  history: Decision[];
  canDecide: boolean;
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  blockedHint?: string;
}) {
  const required = summary.total - summary.NO_CORRESPONDE;
  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <HabilitationBadge state={state} />
      </div>
      {state === "REQUIERE_REVISION" && (
        <p className="text-sm text-amber-900">Se había habilitado, pero algo cambió después (un documento venció, se reemplazó o tiene observaciones).</p>
      )}
      <p className="text-sm text-slate-600">
        {required > 0 ? (
          <>
            {summary.APROBADO} de {required} requisitos aprobados y vigentes
            {summary.POR_CONFIRMAR > 0 && <> (incluye {summary.POR_CONFIRMAR} por confirmar si corresponden)</>}.
          </>
        ) : (
          blockedHint ?? "Aún no hay requisitos para evaluar."
        )}
      </p>
      <SummaryChips summary={summary} />
      {canDecide && (
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-700 underline">Registrar decisión</summary>
          <ActionForm action={action} submitLabel="Guardar decisión" className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4">
            <input type="hidden" name="scope" value={scope} />
            <input type="hidden" name="subjectId" value={subjectId} />
            <Field label="Decisión" hint={summary.complete ? undefined : "Para habilitar, todo lo que corresponde debe estar aprobado y vigente."}>
              <Select name="outcome" required defaultValue={summary.complete ? "HABILITADO" : "NO_HABILITADO"}>
                {summary.complete && <option value="HABILITADO">Habilitar</option>}
                <option value="NO_HABILITADO">No habilitar</option>
              </Select>
            </Field>
            <Field label="Motivo" hint="Obligatorio. Queda registrado con tu nombre y la fecha.">
              <textarea name="reason" required minLength={10} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </Field>
          </ActionForm>
        </details>
      )}
      {history.length > 0 && (
        <details className="text-sm text-slate-600">
          <summary className="cursor-pointer">Historial de decisiones ({history.length})</summary>
          <ul className="mt-2 space-y-1">
            {history.map((d) => (
              <li key={d.id}>
                {formatDate(d.createdAt)} · {d.outcome === "HABILITADO" ? "Habilitado" : "No habilitado"} · «{d.reason}»
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="text-xs text-slate-400">Este estado depende solo de los requisitos. No tiene relación con pagos ni suscripciones.</p>
    </section>
  );
}
