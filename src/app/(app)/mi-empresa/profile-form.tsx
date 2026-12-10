import { ActionForm } from "@/components/action-form";
import { Field, Select, TextInput, YesNoUnknown } from "@/components/fields";
import { MUTUALS } from "@/lib/mutual";
import { saveProfileAction } from "./actions";

type Profile = {
  economicActivity: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  dotacion: number | null;
  mutual: string | null;
  tieneTrabajadoresDependientes: boolean | null;
  entregaEpp: boolean | null;
  usaSustanciasQuimicas: boolean | null;
  tieneExposiciones: boolean | null;
  agentesRiesgo: string[];
  agentesRiesgoDeclarados: boolean;
  cargosRequierenLicencias: boolean | null;
  tareasConProcedimiento: boolean | null;
} | null;

const AGENTS = [
  "Ruido",
  "Sílice",
  "Radiación UV",
  "TMERT (trastornos musculoesqueléticos)",
  "Manejo manual de carga",
  "Otros agentes",
];

export function ProfileForm({
  organizationId,
  profile,
}: {
  organizationId: string;
  profile: Profile;
}) {
  const agentes = profile?.agentesRiesgoDeclarados
    ? profile.agentesRiesgo.length
      ? "si"
      : "no"
    : "";
  return (
    <ActionForm
      action={saveProfileAction}
      submitLabel="Guardar datos"
      className="grid gap-4 sm:grid-cols-2"
      draftKey={`perfil-${organizationId}`}
    >
      <input type="hidden" name="organizationId" value={organizationId} />
      <Field label="Actividad o rubro">
        <TextInput
          name="economicActivity"
          defaultValue={profile?.economicActivity ?? ""}
        />
      </Field>
      <Field
        label="Dotación (número de trabajadores)"
        hint="Déjalo vacío si no lo sabes."
      >
        <TextInput
          name="dotacion"
          inputMode="numeric"
          defaultValue={profile?.dotacion ?? ""}
        />
      </Field>
      <Field label="Contacto">
        <TextInput
          name="contactName"
          defaultValue={profile?.contactName ?? ""}
        />
      </Field>
      <Field label="Correo de contacto">
        <TextInput
          name="contactEmail"
          type="email"
          defaultValue={profile?.contactEmail ?? ""}
        />
      </Field>
      <Field label="Teléfono de contacto">
        <TextInput
          name="contactPhone"
          defaultValue={profile?.contactPhone ?? ""}
        />
      </Field>
      <Field label="Mutual (organismo administrador)">
        <Select name="mutual" defaultValue={profile?.mutual ?? ""}>
          <option value="">No sé todavía</option>
          {Object.entries(MUTUALS).map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </Select>
      </Field>
      <YesNoUnknown
        name="dependientes"
        label="¿Tiene trabajadores con contrato de trabajo?"
        defaultValue={profile?.tieneTrabajadoresDependientes}
      />
      <YesNoUnknown
        name="epp"
        label="¿Entrega elementos de protección personal?"
        defaultValue={profile?.entregaEpp}
      />
      <YesNoUnknown
        name="quimicos"
        label="¿Usa sustancias o productos químicos?"
        defaultValue={profile?.usaSustanciasQuimicas}
      />
      <YesNoUnknown
        name="exposiciones"
        label="¿Hay exposiciones con vigilancia de salud?"
        defaultValue={profile?.tieneExposiciones}
      />
      <YesNoUnknown
        name="licencias"
        label="¿Algún cargo requiere licencias o competencias especiales?"
        defaultValue={profile?.cargosRequierenLicencias}
      />
      <YesNoUnknown
        name="procedimientos"
        label="¿Hay tareas que requieren procedimiento de trabajo seguro?"
        defaultValue={profile?.tareasConProcedimiento}
      />
      <Field label="¿Hay agentes de riesgo (ruido, sílice, UV…)?">
        <Select name="agentes" defaultValue={agentes}>
          <option value="">No sé todavía</option>
          <option value="no">No</option>
          <option value="si">Sí (marca cuáles)</option>
        </Select>
      </Field>
      <fieldset className="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2 sm:grid-cols-3">
        {AGENTS.map((a) => (
          <label key={a} className="flex items-center gap-2">
            <input
              type="checkbox"
              name="agentesLista"
              value={a}
              defaultChecked={profile?.agentesRiesgo.includes(a)}
            />{" "}
            {a}
          </label>
        ))}
      </fieldset>
    </ActionForm>
  );
}
