"use client";

import { startTransition, useActionState, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Send } from "lucide-react";
import { StepDots } from "@/components/ui/big-tile";
import { buttonClass } from "@/components/ui/button";
import { inputClass } from "@/components/fields";
import { MUTUALS } from "@/lib/mutual";
import { MOTIVOS } from "@/lib/motivos";
import { submitRequestAction } from "../actions";

type Tri = boolean | null | undefined;
export type WizardProps = {
  organizationId: string;
  type: "mandante" | "contratista" | "subcontratista";
  profile: {
    economicActivity: string | null;
    dotacion: number | null;
    mutual: string | null;
    dependientes: Tri;
    epp: Tri;
    quimicos: Tri;
    exposiciones: Tri;
    licencias: Tri;
    procedimientos: Tri;
  };
};

const STEPS = ["Lo que necesitas", "Tu empresa", "El trabajo", "Revisa y envía"];
const EXAMPLES = [
  "Voy a comenzar trabajos en una obra y me pidieron documentos de prevención.",
  "Necesito la documentación para el ingreso de mis trabajadores.",
  "Necesito actualizar mi matriz de riesgos.",
  "No sé qué documentos necesito; quiero que me orienten.",
];
const QUESTIONS = [
  { name: "dependientes", label: "¿Tienes trabajadores con contrato?", key: "dependientes" },
  { name: "epp", label: "¿Entregas ropa o elementos de protección (casco, guantes, zapatos…)?", key: "epp" },
  { name: "quimicos", label: "¿Usan productos químicos (pinturas, solventes, combustibles…)?", key: "quimicos" },
  { name: "exposiciones", label: "¿Hay ruido fuerte, polvo, sol intenso u otros riesgos para la salud?", key: "exposiciones" },
  { name: "licencias", label: "¿Algún trabajador maneja vehículos o maquinaria que requiera licencia?", key: "licencias" },
  { name: "procedimientos", label: "¿Hacen tareas peligrosas (altura, electricidad, excavación…)?", key: "procedimientos" },
] as const;

export function RequestWizard({ organizationId, type, profile }: WizardProps) {
  const [step, setStep] = useState(0);
  const [need, setNeed] = useState("");
  const [state, action, pending] = useActionState(submitRequestAction, {});
  const ref = useRef<HTMLFormElement>(null);
  const [summary, setSummary] = useState<[string, string][]>([]);

  const go = (to: number) => {
    // Antes de avanzar se validan los campos visibles con las reglas del navegador.
    const visible = ref.current?.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] :is(input,textarea)`) ?? [];
    if (to > step && ![...visible].every((el) => el.reportValidity())) return;
    if (to === 3 && ref.current) setSummary(buildSummary(new FormData(ref.current)));
    setStep(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <form
      ref={ref}
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        // Enter en un paso anterior avanza; solo se envía desde «Revisa y envía».
        if (step < 3) return go(step + 1);
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-8"
    >
      <StepDots steps={STEPS} current={step} />
      <input type="hidden" name="organizationId" value={organizationId} />

      <Step n={0} step={step} title="¿Qué necesitas resolver?" help="Cuéntalo con tus palabras. No necesitas saber nombres de decretos ni de documentos. Puedes pedir cualquier documento de prevención, por ejemplo para homologarte con una mandante.">
        <fieldset className="space-y-2">
          <legend className="text-lg font-bold text-marino">¿Para qué lo necesitas? Marca todo lo que corresponda.</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(MOTIVOS)
              .filter(([k]) => k !== "contratistas" || type === "mandante")
              .map(([k, t]) => (
                <label key={k} className="cursor-pointer">
                  <input type="checkbox" name="motivos" value={k} className="peer sr-only" />
                  <span className="flex min-h-14 items-center rounded-2xl border-2 border-marino/15 bg-white px-4 py-2 text-base font-bold text-marino peer-checked:border-marino peer-checked:bg-marino peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-cielo">
                    {t}
                  </span>
                </label>
              ))}
          </div>
        </fieldset>
        <textarea
          name="need"
          required
          minLength={10}
          rows={5}
          value={need}
          onChange={(e) => setNeed(e.target.value)}
          className={`${inputClass} text-lg`}
          placeholder="Ejemplo: me pidieron documentos para entrar a trabajar a una obra."
        />
        <p className="text-base font-semibold text-slate-700">O toca un ejemplo:</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {EXAMPLES.map((ex) => (
            <li key={ex}>
              <button
                type="button"
                onClick={() => setNeed(ex)}
                className="min-h-14 w-full rounded-2xl border-2 border-marino/15 bg-white px-4 py-3 text-left text-base text-marino hover:border-esmeralda"
              >
                «{ex}»
              </button>
            </li>
          ))}
        </ul>
      </Step>

      <Step n={1} step={step} title="Cuéntanos de tu empresa" help="Con estas respuestas sabemos qué documentos te exige la ley. Si no sabes, marca «No sé».">
        <Labeled label="¿A qué se dedica tu empresa?" hint="Ejemplo: montaje eléctrico, aseo industrial, construcción">
          <input name="economicActivity" defaultValue={profile.economicActivity ?? ""} className={inputClass} />
        </Labeled>
        <Labeled label="¿Cuántos trabajadores tiene en total?" hint="Déjalo vacío si no lo sabes.">
          <input name="dotacion" type="number" min={0} inputMode="numeric" defaultValue={profile.dotacion ?? ""} className={inputClass} />
        </Labeled>
        <fieldset className="space-y-2">
          <legend className="text-lg font-bold text-marino">¿En qué mutual está tu empresa?</legend>
          <div className="grid grid-cols-2 gap-2">
            {[...Object.entries(MUTUALS), ["", "No sé"]].map(([v, t]) => (
              <label key={t} className={`cursor-pointer ${v === "" ? "col-span-2" : ""}`}>
                <input type="radio" name="mutual" value={v} defaultChecked={(profile.mutual ?? "") === v} className="peer sr-only" />
                <span className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-marino/15 bg-white px-2 text-center text-base font-bold text-marino peer-checked:border-marino peer-checked:bg-marino peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-cielo">
                  {t}
                </span>
              </label>
            ))}
          </div>
          <p className="text-sm text-slate-500">Es donde llevas a un trabajador si tiene un accidente. Aparece en la liquidación de sueldo.</p>
        </fieldset>
        {QUESTIONS.map((q) => (
          <TriChoice key={q.name} name={q.name} label={q.label} defaultValue={profile[q.key]} />
        ))}
      </Step>

      <Step n={2} step={step} title="Sobre el trabajo" help="Si tu solicitud es por una obra, faena o servicio, cuéntanos dónde. Si no, puedes seguir.">
        <Labeled label="Nombre de la obra, faena o lugar de trabajo">
          <input name="faena" className={inputClass} />
        </Labeled>
        <Labeled label="Comuna o dirección">
          <input name="ubicacion" className={inputClass} />
        </Labeled>
        {type !== "mandante" && (
          <Labeled label={type === "subcontratista" ? "¿Qué empresa contratista te contrata?" : "¿Para qué empresa mandante vas a trabajar?"}>
            <input name="contratante" className={inputClass} />
          </Labeled>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Labeled label="¿Cuándo empiezan?">
            <input name="inicio" type="date" className={inputClass} />
          </Labeled>
          <Labeled label="¿Cuántas personas irán?">
            <input name="trabajadores" type="number" min={0} inputMode="numeric" className={inputClass} />
          </Labeled>
        </div>
        <Labeled label="¿Qué tareas harán?" hint="Ejemplo: trabajo en altura, soldadura, manejo de camiones.">
          <textarea name="tareasCriticas" rows={3} className={inputClass} />
        </Labeled>
        <Labeled label="¿Algo más que quieras contarnos?" hint="Opcional. Por ejemplo: es urgente o el mandante pide algo especial.">
          <textarea name="comentarios" rows={4} maxLength={2000} className={`${inputClass} text-lg`} />
        </Labeled>
      </Step>

      <Step n={3} step={step} title="Revisa y envía" help="Así nos llega tu solicitud. Puedes volver atrás para cambiar algo.">
        <dl className="divide-y divide-borde rounded-2xl border border-borde bg-white">
          {summary.map(([k, v]) => (
            <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-3">
              <dt className="font-semibold text-slate-600">{k}</dt>
              <dd className="text-marino sm:col-span-2">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="rounded-2xl bg-sky-50 p-4 text-base text-sky-900">
          Al enviar, tu prevencionista crea todos tus documentos, los firma y te los entrega aquí. Te avisaremos por la app.
        </p>
      </Step>

      {state.error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-base font-semibold text-red-800">
          {state.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        {step > 0 && (
          <button type="button" onClick={() => go(step - 1)} className={`${buttonClass.big} border-2 border-marino/20 !bg-white !text-marino sm:w-auto`}>
            <ArrowLeft className="size-6" aria-hidden /> Atrás
          </button>
        )}
        {step < 3 ? (
          <button key="siguiente" type="button" onClick={() => go(step + 1)} className={buttonClass.big}>
            Siguiente <ArrowRight className="size-6" aria-hidden />
          </button>
        ) : (
          <button key="enviar" type="submit" disabled={pending} className={buttonClass.bigGreen}>
            <Send className="size-6" aria-hidden /> {pending ? "Enviando…" : "Enviar solicitud"}
          </button>
        )}
      </div>
    </form>
  );
}

function Step({ n, step, title, help, children }: { n: number; step: number; title: string; help: string; children: ReactNode }) {
  // Todos los pasos quedan en el formulario (ocultos) para que nada se pierda al ir y volver.
  return (
    <section data-step={n} hidden={n !== step} className="space-y-5">
      <header>
        <h2 className="text-3xl font-extrabold text-marino">{title}</h2>
        <p className="mt-1 text-lg text-slate-600">{help}</p>
      </header>
      {children}
    </section>
  );
}

function Labeled({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-lg font-bold text-marino">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-slate-500">{hint}</span>}
    </label>
  );
}

/** Pregunta con tres botones grandes: Sí / No / No sé. */
function TriChoice({ name, label, defaultValue }: { name: string; label: string; defaultValue: Tri }) {
  const def = defaultValue === true ? "si" : defaultValue === false ? "no" : "";
  return (
    <fieldset className="space-y-2">
      <legend className="text-lg font-bold text-marino">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        {[
          ["si", "Sí"],
          ["no", "No"],
          ["", "No sé"],
        ].map(([v, t]) => (
          <label key={t} className="cursor-pointer">
            <input type="radio" name={name} value={v} defaultChecked={def === v} className="peer sr-only" />
            <span className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-marino/15 bg-white text-lg font-bold text-marino peer-checked:border-marino peer-checked:bg-marino peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-cielo">
              {t}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function buildSummary(fd: FormData): [string, string][] {
  const t = (k: string) => String(fd.get(k) ?? "").trim();
  const tri = (k: string) => ({ si: "Sí", no: "No" })[t(k) as "si" | "no"] ?? "No sé";
  const rows: [string, string][] = [
    ["Para qué", fd.getAll("motivos").map((m) => MOTIVOS[String(m) as keyof typeof MOTIVOS]).filter(Boolean).join(" · ") || "—"],
    ["Lo que necesitas", t("need")],
    ["Actividad", t("economicActivity") || "—"],
    ["Trabajadores", t("dotacion") || "No sé"],
    ["Mutual", MUTUALS[t("mutual") as keyof typeof MUTUALS] ?? "No sé"],
    ...QUESTIONS.map((q) => [q.label, tri(q.name)] as [string, string]),
    ["Obra o faena", [t("faena"), t("ubicacion")].filter(Boolean).join(", ") || "—"],
  ];
  if (t("contratante")) rows.push(["Empresa que te contrata", t("contratante")]);
  if (t("inicio")) rows.push(["Inicio", t("inicio")]);
  if (t("trabajadores")) rows.push(["Personas en la obra", t("trabajadores")]);
  if (t("tareasCriticas")) rows.push(["Tareas", t("tareasCriticas")]);
  if (t("comentarios")) rows.push(["Algo más", t("comentarios")]);
  return rows;
}
