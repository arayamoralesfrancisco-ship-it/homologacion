import { ActionForm } from "@/components/action-form";
import { Field, Select, TextInput } from "@/components/fields";
import { CENTER_ROWS, DOCS, DOC_STATE_LABEL, ORGANISMOS, REQUESTS, RISKS, ROLE_ROWS, type IntakeAnswers } from "@/lib/intake";
import { saveIntakeAction } from "./actions";

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <legend className="px-1 text-lg font-semibold">
        <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-sm text-white">{n}</span>
        {title}
      </legend>
      {hint && <p className="-mt-2 text-sm text-slate-500">{hint}</p>}
      {children}
    </fieldset>
  );
}

const area = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 focus:border-slate-900 focus:outline-none";

export function IntakeForm({ organizationId, a, defaults }: { organizationId: string; a: IntakeAnswers | null; defaults: { razonSocial: string; rut: string; rubro: string; trabajadores: number | null } }) {
  return (
    <ActionForm action={saveIntakeAction} submitLabel="Guardar" pendingLabel="Guardando…" className="space-y-6" draftKey={`levantamiento-${organizationId}`}>
      <input type="hidden" name="organizationId" value={organizationId} />

      <Step n={1} title="Datos de la empresa">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Razón social *"><TextInput name="razonSocial" defaultValue={a?.empresa.razonSocial ?? defaults.razonSocial} /></Field>
          <Field label="RUT de la empresa *"><TextInput name="rut" placeholder="76.123.456-7" defaultValue={a?.empresa.rut ?? defaults.rut} /></Field>
          <Field label="Domicilio comercial" hint="Calle, número y comuna."><TextInput name="domicilio" defaultValue={a?.empresa.domicilio} /></Field>
          <div />
          <Field label="Nombre del representante legal *"><TextInput name="representante" defaultValue={a?.empresa.representante} /></Field>
          <Field label="RUT del representante legal"><TextInput name="representanteRut" defaultValue={a?.empresa.representanteRut ?? ""} /></Field>
        </div>
      </Step>

      <Step n={2} title="Cantidad de trabajadores">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="¿Cuántos trabajadores tiene hoy? *"><TextInput name="trabajadoresActuales" inputMode="numeric" defaultValue={a?.trabajadores.actuales ?? defaults.trabajadores ?? ""} /></Field>
          <Field label="¿Cuántos se incorporarán a las próximas faenas?" hint="Déjalo vacío si no lo sabes."><TextInput name="trabajadoresProximos" inputMode="numeric" defaultValue={a?.trabajadores.proximos ?? ""} /></Field>
        </div>
      </Step>

      <Step n={3} title="Cargos y funciones" hint="Un cargo por fila. Por ejemplo: «Soldador» — «Soldadura de estructuras en taller y terreno» — 4.">
        <div className="space-y-3">
          {Array.from({ length: ROLE_ROWS }, (_, i) => {
            const c = a?.cargos[i];
            return (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_6rem]">
                <TextInput name={`cargo_${i}`} aria-label={`Cargo ${i + 1}`} placeholder={i === 0 ? "Cargo *" : "Cargo"} defaultValue={c?.cargo} />
                <TextInput name={`funciones_${i}`} aria-label={`Funciones del cargo ${i + 1}`} placeholder="¿Qué hace?" defaultValue={c?.funciones} />
                <TextInput name={`cantidad_${i}`} aria-label={`Cantidad de personas en el cargo ${i + 1}`} placeholder="N.º" inputMode="numeric" defaultValue={c?.cantidad ?? ""} />
              </div>
            );
          })}
        </div>
      </Step>

      <Step n={4} title="Actividad económica">
        <Field label="Rubro de la empresa *" hint="Por ejemplo: construcción, montaje industrial, aseo, transporte."><TextInput name="rubro" defaultValue={a?.actividad.rubro ?? defaults.rubro} /></Field>
        <Field label="¿Qué trabajos o servicios realiza?"><textarea name="servicios" rows={3} className={area} defaultValue={a?.actividad.servicios} /></Field>
      </Step>

      <Step n={5} title="Centros de trabajo y faenas" hint="Dónde trabajan hoy y dónde empezarán los próximos trabajos.">
        <div className="space-y-3">
          {Array.from({ length: CENTER_ROWS }, (_, i) => {
            const c = a?.centros[i];
            return (
              <div key={i} className="grid gap-2 sm:grid-cols-[9rem_2fr_1fr_1fr]">
                <Select name={`centroTipo_${i}`} aria-label={`Tipo de lugar ${i + 1}`} defaultValue={c?.tipo ?? "ACTUAL"}>
                  <option value="ACTUAL">Actual</option>
                  <option value="PROXIMO">Próximo</option>
                </Select>
                <TextInput name={`centroDireccion_${i}`} aria-label={`Dirección o nombre de la faena ${i + 1}`} placeholder={i === 0 ? "Dirección o faena *" : "Dirección o faena"} defaultValue={c?.direccion} />
                <TextInput name={`centroComuna_${i}`} aria-label={`Comuna ${i + 1}`} placeholder="Comuna" defaultValue={c?.comuna} />
                <TextInput name={`centroMandante_${i}`} aria-label={`Mandante en ese lugar ${i + 1}`} placeholder="Mandante (si hay)" defaultValue={c?.mandante} />
              </div>
            );
          })}
        </div>
      </Step>

      <Step n={6} title="Organismo administrador">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="¿A cuál está adherida la empresa? *">
            <Select name="organismo" defaultValue={a?.organismo.nombre ?? ""}>
              <option value="">Elige una opción</option>
              {ORGANISMOS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </Select>
          </Field>
          <Field label="¿Recibe asesoría preventiva de ese organismo?">
            <Select name="asesoria" defaultValue={a?.organismo.asesoria ?? ""}>
              <option value="">Elige una opción</option>
              <option value="SI">Sí</option>
              <option value="NO">No</option>
              <option value="NO_SABE">No sé</option>
            </Select>
          </Field>
        </div>
      </Step>

      <Step n={7} title="Documentación de prevención que ya tiene" hint="Marca lo que la empresa tiene hoy. No importa si falta: para eso es este levantamiento.">
        <div className="divide-y divide-slate-100">
          {DOCS.map((d) => (
            <div key={d.key} className="grid items-center gap-2 py-2 sm:grid-cols-[1fr_12rem]">
              <span className="text-sm">{d.label}</span>
              <Select name={`doc_${d.key}`} aria-label={d.label} defaultValue={a?.documentos[d.key] ?? ""}>
                <option value="">No sé</option>
                {(Object.keys(DOC_STATE_LABEL) as (keyof typeof DOC_STATE_LABEL)[]).map((k) => <option key={k} value={k}>{DOC_STATE_LABEL[k]}</option>)}
              </Select>
            </div>
          ))}
        </div>
        <Field label="¿Otros documentos? (opcional)"><TextInput name="documentosOtros" defaultValue={a?.documentosOtros} /></Field>
      </Step>

      <Step n={8} title="Riesgos y condiciones de trabajo" hint="Marca todos los que estén presentes en sus actividades.">
        <div className="grid gap-2 sm:grid-cols-2">
          {RISKS.map((r) => (
            <label key={r.key} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <input type="checkbox" name="riesgos" value={r.key} defaultChecked={a?.riesgos.includes(r.key)} className="h-4 w-4" />
              {r.label}
            </label>
          ))}
        </div>
        <Field label="¿Otros riesgos? (opcional)"><TextInput name="riesgosOtros" defaultValue={a?.riesgosOtros} /></Field>
      </Step>

      <Step n={9} title="Requerimientos del mandante">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="¿Trabaja para un mandante o empresa principal?">
            <Select name="trabajaMandante" defaultValue={a?.mandante.trabaja ?? ""}>
              <option value="">Elige una opción</option>
              <option value="SI">Sí</option>
              <option value="NO">No</option>
            </Select>
          </Field>
          <Field label="¿Cuál o cuáles?"><TextInput name="mandantes" defaultValue={a?.mandante.nombres} /></Field>
        </div>
        <p className="text-sm font-medium text-slate-700">¿Qué les han pedido?</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {REQUESTS.map((r) => (
            <label key={r.key} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <input type="checkbox" name="solicitudes" value={r.key} defaultChecked={a?.mandante.solicitudes.includes(r.key)} className="h-4 w-4" />
              {r.label}
            </label>
          ))}
        </div>
        <Field label="Cuéntanos qué les pidieron" hint="Si tienes el listado del mandante, súbelo después en «Documentos de la empresa»."><textarea name="solicitudesDetalle" rows={3} className={area} defaultValue={a?.mandante.detalle} /></Field>
      </Step>

      <Step n={10} title="Plazos">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="¿Cuándo comienzan las actividades? *"><TextInput type="date" name="fechaInicio" defaultValue={a?.plazos.inicio ?? ""} /></Field>
          <Field label="¿Para qué fecha necesitan la documentación lista?"><TextInput type="date" name="fechaEntrega" defaultValue={a?.plazos.entrega ?? ""} /></Field>
        </div>
        <Field label="Comentarios para el equipo de prevención (opcional)"><textarea name="comentarios" rows={3} className={area} defaultValue={a?.comentarios} /></Field>
      </Step>

      <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
        <input type="checkbox" name="enviar" value="1" className="mt-0.5 h-5 w-5" />
        <span>
          <strong>Está completo: enviarlo al equipo de prevención.</strong> Si no lo marcas, se guarda como borrador. Las preguntas con * son necesarias para enviar.
        </span>
      </label>
    </ActionForm>
  );
}
