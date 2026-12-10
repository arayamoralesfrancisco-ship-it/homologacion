import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { professionalRoleOf } from "@/server/service";
import { evaluateChecklist } from "@/server/catalog/service";
import type { Facts } from "@/server/catalog/engine";
import { OutcomeBadge } from "@/components/outcome";

type SP = Record<string, string | string[] | undefined>;
const one = (sp: SP, k: string) =>
  (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";
const tri = (v: string) => (v === "si" ? true : v === "no" ? false : undefined);

function factsFrom(sp: SP): Facts {
  const dot = Number.parseInt(one(sp, "dotacion"), 10);
  const criticas = one(sp, "criticas");
  return {
    empresa: {
      dotacion: Number.isFinite(dot) && dot >= 0 ? dot : undefined,
      tieneTrabajadores: tri(one(sp, "trabajadores")),
      tieneTrabajadoresDependientes: tri(one(sp, "dependientes")),
      entregaEpp: tri(one(sp, "eppEmpresa")),
      usaSustanciasQuimicas: tri(one(sp, "quimicos")),
      tieneExposiciones: tri(one(sp, "exposiciones")),
      agentesRiesgo:
        one(sp, "agentes") === "si"
          ? ["agentes declarados"]
          : one(sp, "agentes") === "no"
            ? []
            : undefined,
      regimenSubcontratacion: tri(one(sp, "subcontratacion")),
      cargosRequierenLicencias: tri(one(sp, "licencias")),
      tareasConProcedimiento: tri(one(sp, "procedimientos")),
    },
    trabajador: {
      vinculo: (["CONTRATO_TRABAJO", "HONORARIOS", "OTRO"] as const).find(
        (v) => v === one(sp, "vinculo"),
      ),
    },
    asignacion: {
      requiereEpp: tri(one(sp, "epp")),
      operaEquiposOVehiculos: tri(one(sp, "equipos")),
      tareasCriticas:
        criticas === "si"
          ? ["tareas críticas declaradas"]
          : criticas === "no"
            ? []
            : undefined,
      requiereAptitudEspecial: tri(one(sp, "aptitud")),
      esAsignacionAFaena: tri(one(sp, "faena")),
    },
  };
}

const TRI = [
  ["", "No sé"],
  ["si", "Sí"],
  ["no", "No"],
] as const;

function Tri({ name, label, sp }: { name: string; label: string; sp: SP }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <select
        name={name}
        defaultValue={one(sp, name)}
        className="rounded-lg border border-slate-300 px-2 py-1.5"
      >
        {TRI.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export default async function SimuladorPage({
  searchParams,
}: PageProps<"/requisitos/simulador">) {
  const sp = (await searchParams) as SP;
  const { ctx, user } = await requireAccess();
  if (!user.isPlatformAdmin && !(await professionalRoleOf(user.id))) notFound();
  const plantilla =
    one(sp, "plantilla") === "LIBRO_DOCUMENTOS_LEGALES"
      ? "LIBRO_DOCUMENTOS_LEGALES"
      : "CHECKLIST_INGRESO";
  const result = await evaluateChecklist(ctx, plantilla, factsFrom(sp)).catch(
    () => null,
  );

  return (
    <div className="space-y-6">
      <Link
        href="/requisitos"
        className="text-sm text-slate-500 hover:underline"
      >
        ← Requisitos
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Probar las reglas</h1>
        <p className="mt-1 text-sm text-slate-600">
          Responde lo que sepas. Lo que dejes en «No sé» queda como «requiere
          revisión», nunca como «no aplica». No se guarda nada.
        </p>
      </div>

      <form className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-2">
        <label className="flex items-center justify-between gap-3 text-sm md:col-span-2">
          <span className="font-medium">Plantilla</span>
          <select
            name="plantilla"
            defaultValue={plantilla}
            className="rounded-lg border border-slate-300 px-2 py-1.5"
          >
            <option value="CHECKLIST_INGRESO">
              Checklist de ingreso del trabajador
            </option>
            <option value="LIBRO_DOCUMENTOS_LEGALES">
              Libro de documentos legales de la empresa
            </option>
          </select>
        </label>
        <fieldset className="space-y-3">
          <legend className="mb-2 font-medium">Trabajador y tarea</legend>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Tipo de vínculo</span>
            <select
              name="vinculo"
              defaultValue={one(sp, "vinculo")}
              className="rounded-lg border border-slate-300 px-2 py-1.5"
            >
              <option value="">No sé</option>
              <option value="CONTRATO_TRABAJO">Contrato de trabajo</option>
              <option value="HONORARIOS">Honorarios</option>
              <option value="OTRO">Otro</option>
            </select>
          </label>
          <Tri name="faena" label="¿Va a una faena u obra?" sp={sp} />
          <Tri name="epp" label="¿La tarea requiere EPP?" sp={sp} />
          <Tri name="equipos" label="¿Opera equipos o vehículos?" sp={sp} />
          <Tri
            name="criticas"
            label="¿Tareas críticas (altura, izaje, confinado…)?"
            sp={sp}
          />
          <Tri
            name="aptitud"
            label="¿La tarea exige aptitud especial?"
            sp={sp}
          />
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="mb-2 font-medium">Empresa</legend>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span>Dotación (n.º de trabajadores)</span>
            <input
              name="dotacion"
              inputMode="numeric"
              defaultValue={one(sp, "dotacion")}
              className="w-24 rounded-lg border border-slate-300 px-2 py-1.5"
            />
          </label>
          <Tri name="trabajadores" label="¿Tiene trabajadores?" sp={sp} />
          <Tri name="dependientes" label="¿Con contrato de trabajo?" sp={sp} />
          <Tri name="eppEmpresa" label="¿Entrega EPP?" sp={sp} />
          <Tri name="quimicos" label="¿Usa sustancias químicas?" sp={sp} />
          <Tri
            name="exposiciones"
            label="¿Exposiciones con protocolos?"
            sp={sp}
          />
          <Tri
            name="agentes"
            label="¿Agentes de riesgo (ruido, sílice, UV…)?"
            sp={sp}
          />
          <Tri
            name="subcontratacion"
            label="¿Régimen de subcontratación?"
            sp={sp}
          />
          <Tri
            name="licencias"
            label="¿Cargos con licencias especiales?"
            sp={sp}
          />
          <Tri
            name="procedimientos"
            label="¿Tareas con procedimiento de trabajo seguro?"
            sp={sp}
          />
        </fieldset>
        <button className="rounded-lg bg-slate-900 px-4 py-2.5 font-medium text-white md:col-span-2">
          Ver resultado
        </button>
      </form>

      {result ? (
        <section className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap gap-4 border-b border-slate-200 px-5 py-3 text-sm">
            <span>
              Aplica: <b>{result.totals.APLICA}</b>
            </span>
            <span>
              Requiere revisión: <b>{result.totals.REVISION}</b>
            </span>
            <span>
              No aplica: <b>{result.totals.NO_APLICA}</b>
            </span>
            <span className="text-slate-400">
              Plantilla v{result.templateVersion}
            </span>
          </div>
          <ul className="divide-y divide-slate-100">
            {result.items.map((i) => (
              <li
                key={i.requirementVersionId}
                className="flex flex-wrap items-start justify-between gap-3 px-5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div>
                    <span className="mr-2 font-mono text-xs text-slate-500">
                      {i.code}
                    </span>
                    {i.originalText}
                  </div>
                  <div className="text-sm text-slate-500">{i.explanation}</div>
                </div>
                <OutcomeBadge outcome={i.outcome} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="text-slate-600">El catálogo aún no está importado.</p>
      )}
    </div>
  );
}
