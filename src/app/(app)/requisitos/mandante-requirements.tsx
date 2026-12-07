import { ActionForm } from "@/components/action-form";
import { Field, Select, TextInput } from "@/components/fields";
import type { listMandanteRequirements } from "@/server/catalog/service";
import { createRequirementAction, retireRequirementAction } from "./actions";

const levelLabel = {
  EMPRESA: "Empresa contratista",
  TRABAJADOR: "Trabajador",
  ASIGNACION: "Trabajador en un contrato",
  CONTRATO: "Contrato",
  FAENA: "Faena",
} as const;

export function MandanteRequirements({
  data,
}: {
  data: Awaited<ReturnType<typeof listMandanteRequirements>>;
}) {
  return data.map((m) => (
    <section
      key={m.mandanteId}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
    >
      <div>
        <h2 className="text-lg font-semibold">
          Requisitos propios de {m.legalName}
        </h2>
        <p className="text-sm text-slate-600">
          Exigencias de tu empresa que se suman al catálogo base. Las verán tus
          contratistas en sus checklists. No cambian el catálogo base.
        </p>
      </div>

      {m.requirements.length === 0 ? (
        <p className="text-sm text-slate-500">
          Aún no tienes requisitos propios.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {m.requirements.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-xs text-slate-500">
                    {r.code}
                  </span>
                  <span className="font-medium">{r.current.originalText}</span>
                </div>
                <div className="text-sm text-slate-600">
                  {levelLabel[r.level]} ·{" "}
                  {r.contract
                    ? `Solo contrato ${r.contract.code}`
                    : "Todos los contratos"}
                  {r.site && ` · Solo faena ${r.site.name}`}
                </div>
                {(r.current.expectedEvidence || r.current.legalReference) && (
                  <div className="text-sm text-slate-500">
                    {r.current.expectedEvidence && (
                      <>Respaldo: {r.current.expectedEvidence}. </>
                    )}
                    {r.current.legalReference && (
                      <>Referencia: {r.current.legalReference}.</>
                    )}
                  </div>
                )}
              </div>
              <ActionForm
                action={retireRequirementAction}
                submitLabel="Retirar"
                pendingLabel="Retirando…"
                className="flex items-center gap-2"
              >
                <input type="hidden" name="requirementId" value={r.id} />
              </ActionForm>
            </li>
          ))}
        </ul>
      )}

      <details className="rounded-xl bg-slate-50 p-4">
        <summary className="cursor-pointer font-medium">
          Agregar un requisito
        </summary>
        <ActionForm
          action={createRequirementAction}
          submitLabel="Crear requisito"
          className="mt-4 space-y-3"
          draftKey={`requisito-${m.mandanteId}`}
        >
          <input type="hidden" name="mandanteId" value={m.mandanteId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Código" hint="Corto y único, por ejemplo INT-01.">
              <TextInput name="code" required maxLength={20} />
            </Field>
            <Field label="¿A quién se le exige?">
              <Select name="level" defaultValue="ASIGNACION">
                <option value="ASIGNACION">
                  A cada trabajador que entra a un contrato
                </option>
                <option value="TRABAJADOR">A cada trabajador</option>
                <option value="EMPRESA">A la empresa contratista</option>
              </Select>
            </Field>
          </div>
          <Field label="¿Qué se exige?">
            <TextInput
              name="text"
              required
              minLength={5}
              maxLength={1000}
              placeholder="Ej.: Test de alcohol y drogas al ingreso a faena"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Respaldo esperado (opcional)"
              hint="Qué documento lo acredita."
            >
              <TextInput name="expectedEvidence" maxLength={500} />
            </Field>
            <Field
              label="Referencia (opcional)"
              hint="Contrato, reglamento interno u otra fuente."
            >
              <TextInput name="reference" maxLength={300} />
            </Field>
            <Field label="Contrato">
              <Select name="contractId" defaultValue="">
                <option value="">Todos mis contratos</option>
                {m.contracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Faena">
              <Select name="siteId" defaultValue="">
                <option value="">Todas mis faenas</option>
                {m.sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </ActionForm>
      </details>
    </section>
  ));
}
