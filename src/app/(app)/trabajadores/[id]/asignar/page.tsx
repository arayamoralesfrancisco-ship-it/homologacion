import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getWorker } from "@/server/workers";
import { listContracts, getContract } from "@/server/access";
import { ActionForm } from "@/components/action-form";
import { Field, Select, TextInput, YesNoUnknown } from "@/components/fields";
import { createAssignmentAction } from "../../actions";

export default async function AsignarPage({
  params,
  searchParams,
}: PageProps<"/trabajadores/[id]/asignar">) {
  const { id } = await params;
  const nuevo = (await searchParams).nuevo === "1";
  const { ctx } = await requireAccess();
  const w = await getWorker(ctx, id);
  if (!w) notFound();
  if (!w.canEdit) redirect(`/trabajadores/${w.id}`);

  const contracts = (await listContracts(ctx)).filter(
    (c) => c.contratista.id === w.employer.id && c.status !== "TERMINADO",
  );
  const withSites = await Promise.all(
    contracts.map((c) => getContract(ctx, c.id)),
  );

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <Link
        href={`/trabajadores/${w.id}`}
        className="text-sm text-slate-500 hover:underline"
      >
        ← {w.firstName} {w.lastName}
      </Link>
      <div>
        <p className="text-sm text-slate-500">
          {nuevo ? "Paso 2 de 3 · Contrato y tareas" : "Nueva asignación"}
        </p>
        <h1 className="text-2xl font-semibold">
          ¿Dónde trabajará {w.firstName}?
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Con estas respuestas calculamos qué requisitos corresponden. Si no
          sabes algo, déjalo en «No sé todavía».
        </p>
      </div>
      {contracts.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">
          Tu empresa aún no tiene contratos vigentes. La mandante debe registrar
          el contrato primero.
        </p>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <ActionForm
            action={createAssignmentAction}
            submitLabel="Ver requisitos"
          >
            <input type="hidden" name="workerId" value={w.id} />
            <Field label="Contrato y faena">
              <Select name="destino" required>
                {withSites.map((c) =>
                  c ? (
                    <optgroup
                      key={c.id}
                      label={`${c.title} (${c.code}) · ${c.mandante.legalName}`}
                    >
                      {c.sites.map(({ site }) => (
                        <option key={site.id} value={`${c.id}:${site.id}`}>
                          {site.name}
                        </option>
                      ))}
                      <option value={`${c.id}:`}>Sin faena específica</option>
                    </optgroup>
                  ) : null,
                )}
              </Select>
            </Field>
            <Field label="Tareas que realizará (opcional)">
              <TextInput
                name="taskDescription"
                placeholder="Ej.: soldadura de estructuras"
              />
            </Field>
            <Field label="Fecha de inicio (opcional)">
              <TextInput name="startDate" type="date" />
            </Field>
            <YesNoUnknown
              name="epp"
              label="¿La tarea requiere elementos de protección personal (EPP)?"
            />
            <YesNoUnknown
              name="equipos"
              label="¿Operará equipos o vehículos?"
            />
            <Field label="¿Realizará tareas críticas?">
              <Select name="criticas" defaultValue="">
                <option value="">No sé todavía</option>
                <option value="no">No</option>
                <option value="si">Sí (marca cuáles abajo)</option>
              </Select>
            </Field>
            <fieldset className="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
              {[
                "Trabajo en altura",
                "Izaje",
                "Espacio confinado",
                "Otra tarea crítica",
              ].map((t) => (
                <label key={t} className="flex items-center gap-2">
                  <input type="checkbox" name="criticasLista" value={t} /> {t}
                </label>
              ))}
            </fieldset>
            <YesNoUnknown
              name="aptitud"
              label="¿La tarea exige aptitud o exámenes especiales por normativa?"
            />
          </ActionForm>
        </div>
      )}
    </div>
  );
}
