import type { Applicability } from "@/generated/prisma/client";
import { OutcomeBadge } from "./outcome";
import { ActionForm, type FormState } from "./action-form";
import { Field, Select } from "./fields";
import { formatDate, reviewOutcomeLabel } from "./labels";
import { ItemStatusBadge } from "./status";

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
  decisions: {
    reason: string;
    createdAt: Date;
    outcome: Applicability | null;
  }[];
  evidence: {
    versions: {
      id: string;
      version: number;
      fileName: string;
      sizeBytes: number;
      issuedAt: Date | null;
      expiresAt: Date | null;
      createdAt: Date;
      reviews: Review[];
      aiSuggestions?: Suggestion[];
    }[];
  } | null;
};

type Review = {
  id: string;
  outcome: keyof typeof reviewOutcomeLabel;
  comment: string | null;
  createdAt: Date;
  mandanteId: string;
  mandante: { legalName: string };
  response?: { text: string; createdAt: Date } | null;
};

type Suggestion = {
  id: string;
  status: "SUGERIDA" | "CONFIRMADA" | "DESCARTADA";
  fields: unknown;
  missingFields: string[];
  provider: string;
  model: string;
  createdAt: Date;
};

type ReuseCandidate = {
  versionId: string;
  fileName: string;
  expiresAt: Date | null;
  contractCode: string;
};

type Reviewer = { id: string; legalName: string };

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

const groups: { key: Applicability; title: string; hint: string }[] = [
  {
    key: "APLICA",
    title: "Debes cumplir",
    hint: "Estos requisitos corresponden a este caso.",
  },
  {
    key: "REVISION",
    title: "Por confirmar",
    hint: "Falta un dato o lo debe confirmar un profesional.",
  },
  {
    key: "NO_APLICA",
    title: "No corresponde",
    hint: "Según los datos entregados, no se exige.",
  },
];

export function ChecklistView({
  items,
  canDecide,
  decideAction,
  canUpload = false,
  uploadAction,
  retireAction,
  reviewAs = [],
  reviewAction,
  respondAction,
  reuse = {},
  reuseAction,
  ai,
}: {
  respondAction?: Action;
  reuse?: Record<string, ReuseCandidate[]>;
  reuseAction?: Action;
  items: Item[];
  canDecide: boolean;
  decideAction: Action;
  canUpload?: boolean;
  uploadAction?: Action;
  retireAction?: Action;
  reviewAs?: Reviewer[];
  reviewAction?: Action;
  ai?: { suggest: Action; decide: Action };
}) {
  return (
    <div className="space-y-6">
      {groups.map((g) => {
        const list = items.filter((i) => i.applicability === g.key);
        if (!list.length) return null;
        return (
          <section
            key={g.key}
            className="rounded-2xl border border-slate-200 bg-white"
          >
            <header className="border-b border-slate-200 px-5 py-3">
              <h2 className="font-semibold">
                {g.title}{" "}
                <span className="font-normal text-slate-500">
                  · {list.length}
                </span>
              </h2>
              <p className="text-sm text-slate-500">{g.hint}</p>
            </header>
            <ul className="divide-y divide-slate-100">
              {list.map((i) => (
                <li key={i.id} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">
                        {i.requirementVersion.explanatoryText ??
                          i.requirementVersion.originalText}
                      </div>
                      {i.requirementVersion.expectedEvidence && (
                        <div className="text-sm text-slate-600">
                          Documento de respaldo:{" "}
                          {i.requirementVersion.expectedEvidence}
                        </div>
                      )}
                      <div className="text-xs text-slate-400">
                        {i.requirementVersion.requirement.code}
                        {i.requirementVersion.legalReference && (
                          <> · {i.requirementVersion.legalReference}</>
                        )}
                        {i.origin === "MANDANTE" && (
                          <> · Exigencia de la mandante</>
                        )}
                      </div>
                    </div>
                    <OutcomeBadge outcome={i.applicability} />
                  </div>
                  <ItemHelp item={i} />
                  <p className="text-sm text-slate-500">
                    {i.manualApplicability ? (
                      <>
                        Decidido manualmente: «{i.decisions[0]?.reason}» (
                        {formatDate(i.decisions[0]?.createdAt)}). Cálculo
                        automático: {i.computedExplanation}
                      </>
                    ) : (
                      i.computedExplanation
                    )}
                  </p>
                  {i.applicability !== "NO_APLICA" && (
                    <EvidenceBlock
                      item={i}
                      canUpload={canUpload}
                      uploadAction={uploadAction}
                      retireAction={retireAction}
                      reviewAs={reviewAs}
                      reviewAction={reviewAction}
                      respondAction={respondAction}
                      reuse={reuse[i.id]}
                      reuseAction={reuseAction}
                      ai={ai}
                    />
                  )}
                  {canDecide && (
                    <details className="text-sm">
                      <summary className="cursor-pointer text-slate-600 underline">
                        ¿Este requisito corresponde a este caso?
                      </summary>
                      <ActionForm
                        action={decideAction}
                        submitLabel="Guardar decisión"
                        className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4"
                      >
                        <input type="hidden" name="itemId" value={i.id} />
                        <Field label="Decisión">
                          <Select
                            name="outcome"
                            defaultValue={i.manualApplicability ?? ""}
                            required
                          >
                            <option value="NO_APLICA">No corresponde</option>
                            <option value="APLICA">Sí corresponde</option>
                            <option value="REVISION">
                              Dejar por confirmar
                            </option>
                            {i.manualApplicability && (
                              <option value="AUTO">
                                Volver al cálculo automático
                              </option>
                            )}
                          </Select>
                        </Field>
                        <Field
                          label="Motivo"
                          hint="Obligatorio. Queda registrado con tu nombre y la fecha."
                        >
                          <textarea
                            name="reason"
                            required
                            minLength={10}
                            rows={2}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                          />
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

/** Ayuda en lenguaje simple: para qué sirve, por qué se pide, quién lo pide y cómo entregarlo. Solo usa datos del catálogo; no inventa fundamentos. */
function ItemHelp({ item: i }: { item: Item }) {
  const v = i.requirementVersion;
  const mandante = i.origin === "MANDANTE";
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-slate-600 underline">
        ¿Qué es esto y por qué me lo piden?
      </summary>
      <dl className="mt-2 grid gap-x-4 gap-y-2 rounded-xl bg-slate-50 p-4 sm:grid-cols-[10rem_1fr]">
        <dt className="font-medium text-slate-700">Qué se pide</dt>
        <dd className="text-slate-600">{v.originalText}</dd>
        {v.explanatoryText && (
          <>
            <dt className="font-medium text-slate-700">Para qué sirve</dt>
            <dd className="text-slate-600">{v.explanatoryText}</dd>
          </>
        )}
        <dt className="font-medium text-slate-700">Por qué se pide</dt>
        <dd className="text-slate-600">
          {mandante
            ? "Es una exigencia propia de la mandante para trabajar con ella."
            : "Forma parte del checklist legal base."}
          {v.legalReference && <> Fundamento indicado: {v.legalReference}.</>}{" "}
          En tu caso: {i.computedExplanation}
        </dd>
        <dt className="font-medium text-slate-700">Quién lo pide</dt>
        <dd className="text-slate-600">
          {mandante
            ? "La mandante dueña del contrato."
            : "Cada mandante con la que trabajas revisa este documento."}
        </dd>
        <dt className="font-medium text-slate-700">Cómo acreditarlo</dt>
        <dd className="text-slate-600">
          {v.expectedEvidence ? `${v.expectedEvidence}. ` : ""}Sube un archivo
          PDF, JPG o PNG de hasta 4 MB (sirve una foto tomada con el celular).
        </dd>
      </dl>
      <p className="mt-2 text-xs text-slate-400">
        Información de apoyo; no reemplaza la asesoría de un abogado o
        prevencionista.
      </p>
    </details>
  );
}

function EvidenceBlock({
  item,
  canUpload,
  uploadAction,
  retireAction,
  reviewAs,
  reviewAction,
  respondAction,
  reuse,
  reuseAction,
  ai,
}: {
  respondAction?: Action;
  reuse?: ReuseCandidate[];
  reuseAction?: Action;
  ai?: { suggest: Action; decide: Action };
  item: Item;
  canUpload: boolean;
  uploadAction?: Action;
  retireAction?: Action;
  reviewAs: Reviewer[];
  reviewAction?: Action;
}) {
  const [current, ...older] = item.evidence?.versions ?? [];
  const expired = !!current?.expiresAt && current.expiresAt < new Date();
  // Última revisión de cada mandante sobre la versión actual.
  const latest = new Map<string, Review>();
  for (const r of current?.reviews ?? [])
    if (!latest.has(r.mandanteId)) latest.set(r.mandanteId, r);
  const latestList = [...latest.values()];
  return (
    <div className="rounded-xl border border-slate-200 p-3 text-sm">
      {current ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <a
              href={`/api/documentos/${current.id}`}
              target="_blank"
              rel="noopener"
              className="font-medium text-blue-700 underline"
            >
              {current.fileName}
            </a>
            <div className="text-slate-500">
              Versión {current.version} · cargado el{" "}
              {formatDate(current.createdAt)} ·{" "}
              {(current.sizeBytes / 1024).toFixed(0)} KB
              {current.expiresAt && (
                <span className={expired ? "font-medium text-red-700" : ""}>
                  {" "}
                  · {expired ? "Vencido el" : "Vence el"}{" "}
                  {formatDate(current.expiresAt)}
                </span>
              )}
            </div>
          </div>
          {expired ? (
            <ItemStatusBadge status="VENCIDO" />
          ) : latestList.length === 0 ? (
            <ItemStatusBadge status="EN_REVISION" />
          ) : latestList.length === 1 ? (
            <ItemStatusBadge status={latestList[0].outcome} />
          ) : null}
        </div>
      ) : (
        <p className="font-medium text-slate-700">Falta este documento</p>
      )}
      {latestList.length > 0 && (
        <ul className="mt-2 space-y-1">
          {latestList.map((r) => (
            <li
              key={r.id}
              className={
                r.outcome === "APROBADO"
                  ? "text-slate-600"
                  : "rounded-lg bg-amber-50 p-2 text-amber-950"
              }
            >
              {latestList.length > 1 && <ItemStatusBadge status={r.outcome} />}{" "}
              <strong>{r.mandante.legalName}</strong> ·{" "}
              {reviewOutcomeLabel[r.outcome].toLowerCase()} el{" "}
              {formatDate(r.createdAt)}
              {r.comment && <> · «{r.comment}»</>}
              {r.response && (
                <div className="mt-1 rounded bg-white/70 p-2 text-slate-700">
                  Respuesta de la empresa ({formatDate(r.response.createdAt)}):
                  «{r.response.text}» · esperando nueva revisión
                </div>
              )}
              {r.outcome !== "APROBADO" && !r.response && canUpload && (
                <div className="mt-1 text-sm">
                  Para corregir, carga una versión nueva del documento
                  {respondAction && (
                    <details className="mt-1">
                      <summary className="cursor-pointer underline">
                        o responde sin subir otro archivo
                      </summary>
                      <ActionForm
                        action={respondAction}
                        submitLabel="Enviar respuesta"
                        pendingLabel="Enviando…"
                        className="mt-2 space-y-2"
                      >
                        <input type="hidden" name="reviewId" value={r.id} />
                        <Field
                          label="Tu respuesta"
                          hint="Explica qué corregiste o por qué el documento sí cumple. La mandante lo revisará de nuevo."
                        >
                          <textarea
                            name="text"
                            required
                            minLength={10}
                            maxLength={2000}
                            rows={2}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                          />
                        </Field>
                      </ActionForm>
                    </details>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {current && ai && canUpload && (
        <AiBlock
          versionId={current.id}
          suggestion={current.aiSuggestions?.[0]}
          ai={ai}
        />
      )}
      {current && !expired && reviewAction && reviewAs.length > 0 && (
        <details
          className="mt-2"
          open={reviewAs.some(
            (m) => !latest.has(m.id) || !!latest.get(m.id)?.response,
          )}
        >
          <summary className="cursor-pointer font-medium text-slate-700 underline">
            Revisar este documento
          </summary>
          <ActionForm
            action={reviewAction}
            submitLabel="Guardar revisión"
            className="mt-3 space-y-3 rounded-xl bg-slate-50 p-4"
          >
            <input type="hidden" name="versionId" value={current.id} />
            {reviewAs.length === 1 ? (
              <input type="hidden" name="mandanteId" value={reviewAs[0].id} />
            ) : (
              <Field label="Revisas como">
                <Select name="mandanteId" required>
                  {reviewAs.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.legalName}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Resultado">
              <Select name="outcome" required defaultValue="">
                <option value="" disabled>
                  Elige…
                </option>
                <option value="APROBADO">Aprobar</option>
                <option value="OBSERVADO">
                  Pedir corrección (con observaciones)
                </option>
                <option value="RECHAZADO">Rechazar</option>
              </Select>
            </Field>
            <Field
              label="Comentario para la empresa"
              hint="Obligatorio si pides corrección o rechazas: explica qué debe corregir."
            >
              <textarea
                name="comment"
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </Field>
          </ActionForm>
        </details>
      )}
      {older.length > 0 && (
        <details className="mt-2 text-slate-500">
          <summary className="cursor-pointer">
            Versiones anteriores ({older.length})
          </summary>
          <ul className="mt-1 space-y-1">
            {older.map((v) => (
              <li key={v.id}>
                <a
                  href={`/api/documentos/${v.id}`}
                  target="_blank"
                  rel="noopener"
                  className="underline"
                >
                  v{v.version} · {v.fileName}
                </a>{" "}
                · {formatDate(v.createdAt)}
                {v.reviews.map((r) => (
                  <div key={r.id} className="ml-4">
                    {r.mandante.legalName}:{" "}
                    {reviewOutcomeLabel[r.outcome].toLowerCase()} el{" "}
                    {formatDate(r.createdAt)}
                    {r.comment && <> · «{r.comment}»</>}
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </details>
      )}
      {canUpload && reuseAction && reuse && reuse.length > 0 && (
        <details className="mt-2" open={!current}>
          <summary className="cursor-pointer text-slate-600 underline">
            Usar el documento de otra asignación de este trabajador
          </summary>
          <ActionForm
            action={reuseAction}
            submitLabel="Usar este documento"
            pendingLabel="Copiando…"
            className="mt-3 space-y-3"
          >
            <input type="hidden" name="itemId" value={item.id} />
            <Field
              label="Documento"
              hint="Al usarlo autorizas que esta mandante lo vea. Lo revisará por su cuenta."
            >
              <Select name="sourceVersionId" required>
                {reuse.map((c) => (
                  <option key={c.versionId} value={c.versionId}>
                    {c.fileName} · contrato {c.contractCode}
                    {c.expiresAt
                      ? ` · vence el ${formatDate(c.expiresAt)}`
                      : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </ActionForm>
        </details>
      )}
      {canUpload && uploadAction && (
        <details className="mt-2" open={!current}>
          <summary className="cursor-pointer text-slate-600 underline">
            {current ? "Cargar una versión nueva" : "Cargar documento"}
          </summary>
          <ActionForm
            action={uploadAction}
            submitLabel="Cargar"
            pendingLabel="Cargando…"
            className="mt-3 space-y-3"
          >
            <input type="hidden" name="itemId" value={item.id} />
            <Field
              label="Archivo"
              hint="PDF, JPG o PNG, hasta 4 MB. Desde el celular puedes tomar una foto."
            >
              <input
                name="file"
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className="mt-1 block w-full text-sm"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Fecha de emisión (opcional)">
                <input
                  name="issuedAt"
                  type="date"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </Field>
              <Field
                label="Fecha de vencimiento"
                hint="Solo si el documento vence."
              >
                <input
                  name="expiresAt"
                  type="date"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </Field>
            </div>
          </ActionForm>
        </details>
      )}
      {canUpload && retireAction && current && (
        <details className="mt-2">
          <summary className="cursor-pointer text-slate-500 underline">
            ¿Lo cargaste por error?
          </summary>
          <ActionForm
            action={retireAction}
            submitLabel="Retirar documento"
            className="mt-3 space-y-3"
          >
            <input type="hidden" name="versionId" value={current.id} />
            <Field label="Motivo" hint="No se borra: queda en el historial.">
              <input
                name="reason"
                required
                minLength={5}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </Field>
          </ActionForm>
        </details>
      )}
    </div>
  );
}

type Field = {
  field: string;
  label: string;
  value: string;
  confidence: string;
  source: string;
};

function AiBlock({
  versionId,
  suggestion,
  ai,
}: {
  versionId: string;
  suggestion?: Suggestion;
  ai: { suggest: Action; decide: Action };
}) {
  const fields = (suggestion?.fields ?? []) as Field[];
  return (
    <div className="mt-2 rounded-lg border border-violet-200 bg-violet-50/50 p-3">
      {!suggestion || suggestion.status !== "SUGERIDA" ? (
        <ActionForm
          action={ai.suggest}
          submitLabel="Sugerir datos con IA"
          pendingLabel="Analizando…"
          className="space-y-2"
        >
          <input type="hidden" name="versionId" value={versionId} />
          <p className="text-xs text-violet-900">
            La IA lee el documento y sugiere fechas. No aprueba ni rechaza: tú
            confirmas.
            {suggestion && (
              <>
                {" "}
                Última sugerencia:{" "}
                {suggestion.status === "CONFIRMADA"
                  ? "confirmada"
                  : "descartada"}
                .
              </>
            )}
          </p>
        </ActionForm>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-medium text-violet-900">
            Sugerencia de IA ({suggestion.provider} · {suggestion.model}) —
            revisa antes de confirmar
          </p>
          {fields.length > 0 ? (
            <ul className="space-y-1">
              {fields.map((f) => (
                <li key={f.field}>
                  <strong>{f.label}:</strong> {f.value}{" "}
                  <span className="text-xs text-slate-500">
                    · confianza {f.confidence} · {f.source}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No se detectaron datos.</p>
          )}
          {suggestion.missingFields.length > 0 && (
            <p className="text-xs text-slate-500">
              No detectado: {suggestion.missingFields.join(", ")}.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <ActionForm
              action={ai.decide}
              submitLabel="Confirmar y completar fechas vacías"
              className="inline"
            >
              <input type="hidden" name="suggestionId" value={suggestion.id} />
              <input type="hidden" name="decision" value="accept" />
            </ActionForm>
            <ActionForm
              action={ai.decide}
              submitLabel="Descartar"
              className="inline"
            >
              <input type="hidden" name="suggestionId" value={suggestion.id} />
              <input type="hidden" name="decision" value="discard" />
            </ActionForm>
          </div>
        </div>
      )}
    </div>
  );
}
