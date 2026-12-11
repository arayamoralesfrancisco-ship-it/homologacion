"use client";

import { useActionState, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Plus, Search, Send, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { inputClass } from "@/components/fields";
import { MUTUALS } from "@/lib/mutual";
import { A_MEDIDA, DOCUMENTOS, GRUPOS, buscarDocumentos, grupoDe } from "@/lib/documentos";
import { submitRequestAction } from "../actions";

export type WizardProps = {
  organizationId: string;
  type: "mandante" | "contratista" | "subcontratista";
  profile: { economicActivity: string | null; dotacion: number | null; mutual: string | null };
};

type Picked = { key: string; value: string; title: string };

/**
 * Pedir documentos en 2 pasos: (1) preguntas sobre la empresa; (2) checklist de homologación con buscador.
 * El cliente marca solo lo que necesita (puede quitar cualquiera) y envía. Si no encuentra uno, lo pide por su nombre.
 */
export function RequestWizard({ organizationId, type, profile }: WizardProps) {
  const [state, action, pending] = useActionState(submitRequestAction, {});
  const [step, setStep] = useState<0 | 1>(0);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Picked[]>([]);

  const has = (key: string) => picked.some((p) => p.key === key);
  const custom = query.trim();
  const shown = custom ? buscarDocumentos(custom) : DOCUMENTOS;
  const customKey = `${A_MEDIDA}:${custom.toLowerCase()}`;
  const canAddCustom = custom.length >= 3 && !has(customKey);

  const toggle = (p: Picked) => setPicked((list) => (list.some((x) => x.key === p.key) ? list.filter((x) => x.key !== p.key) : [...list, p]));
  const addCustom = () => {
    toggle({ key: customKey, value: `${A_MEDIDA}:${custom}`, title: custom });
    setQuery("");
  };
  const goTo = (n: 0 | 1) => {
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  return (
    <form
      action={action}
      className="space-y-4"
      onKeyDown={(e) => {
        // En las preguntas, Enter avanza en vez de enviar el formulario.
        if (step === 0 && e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          goTo(1);
        }
      }}
    >
      <input type="hidden" name="organizationId" value={organizationId} />
      {picked.map((p) => (
        <input key={p.key} type="hidden" name="doc" value={p.value} />
      ))}

      <p className="text-base font-bold tracking-wide text-esmeralda uppercase">Paso {step + 1} de 2</p>

      {/* Los campos del paso 1 siguen en la página (ocultos) para que se envíen junto con la lista. */}
      <section className={step === 0 ? "space-y-5" : "hidden"}>
        <header>
          <h1 className="text-3xl font-extrabold text-marino">Cuéntanos de tu empresa</h1>
          <p className="mt-1 text-lg text-slate-600">Así tus documentos salen con tus datos. Si no sabes algo, déjalo en blanco.</p>
        </header>
        <Labeled label="¿A qué se dedica tu empresa?" hint="Ejemplo: montaje eléctrico, aseo industrial, construcción">
          <input name="economicActivity" defaultValue={profile.economicActivity ?? ""} className={inputClass} />
        </Labeled>
        <Labeled label="¿Cuántos trabajadores tiene?">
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
        </fieldset>
        <Labeled label="Obra o faena (opcional)" hint="Si los documentos son para una obra o faena, escribe su nombre.">
          <input name="faena" className={inputClass} />
        </Labeled>
        {type !== "mandante" && (
          <Labeled label={type === "subcontratista" ? "¿Qué empresa contratista te contrata? (opcional)" : "¿Para qué empresa mandante trabajarás? (opcional)"}>
            <input name="contratante" className={inputClass} />
          </Labeled>
        )}
        <Labeled label="¿Algo más que quieras contarnos? (opcional)" hint="Por ejemplo: es urgente o el mandante pide algo especial.">
          <textarea name="comentarios" rows={3} maxLength={2000} className={`${inputClass} text-lg`} />
        </Labeled>
        <button type="button" onClick={() => goTo(1)} className={buttonClass.bigGreen}>
          Continuar <ArrowRight className="size-6" aria-hidden />
        </button>
      </section>

      <section className={step === 1 ? "space-y-6" : "hidden"}>
        <button type="button" onClick={() => goTo(0)} className="inline-flex min-h-12 items-center gap-2 text-base font-bold text-marino underline-offset-4 hover:underline">
          <ArrowLeft className="size-5" aria-hidden /> Volver a los datos de tu empresa
        </button>

        <div className="space-y-3">
          <h1>
            <label htmlFor="buscar" className="block text-3xl leading-tight font-extrabold text-marino">
              Selecciona el tipo de documentos de la homologación de prevención
            </label>
          </h1>
          <p className="text-lg text-slate-600">Marca solo los que necesitas. Escribe para encontrarlos más rápido.</p>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              id="buscar"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (!shown.length && canAddCustom) addCustom();
              }}
              placeholder="Ejemplo: matriz, procedimiento, EPP"
              autoComplete="off"
              className={`${inputClass} !mt-0 min-h-16 pl-13 text-lg`}
            />
          </div>
        </div>

        {GRUPOS.map((g) => {
          const items = shown.filter((d) => grupoDe(d.code) === g.id);
          if (!items.length) return null;
          return (
            <fieldset key={g.id} className="space-y-2">
              <legend className="mb-2 text-xl font-extrabold text-marino">{g.title}</legend>
              {items.map((d) => (
                <label key={d.code} className="flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border-2 border-marino/15 bg-white px-4 py-3 has-checked:border-esmeralda has-checked:bg-emerald-50 has-focus-visible:outline-2 has-focus-visible:outline-cielo">
                  <input type="checkbox" checked={has(d.code)} onChange={() => toggle({ key: d.code, value: d.code, title: d.title })} className="size-6 shrink-0 accent-esmeralda" />
                  <span className="text-base font-bold text-marino">{d.title}</span>
                </label>
              ))}
            </fieldset>
          );
        })}

        {custom && (
          <div className="space-y-2">
            {!shown.length && <p className="text-lg text-slate-600">No encontramos «{custom}» en la lista.</p>}
            {canAddCustom && (
              <button
                type="button"
                onClick={addCustom}
                className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed border-marino/25 bg-white px-4 py-3 text-left text-base text-marino hover:border-esmeralda"
              >
                <Plus className="size-6 shrink-0 text-slate-500" aria-hidden />
                <span>
                  {shown.length ? "¿No es ninguno? " : ""}Pedir «<strong>{custom}</strong>»
                </span>
              </button>
            )}
          </div>
        )}

        <section className="space-y-3 rounded-3xl border-2 border-borde bg-white p-5" aria-live="polite">
          <h2 className="text-2xl font-extrabold text-marino">Documentos seleccionados · {picked.length}</h2>
          {picked.length === 0 ? (
            <p className="text-lg text-slate-600">Aún no marcas documentos. Marca al menos uno para enviar.</p>
          ) : (
            <ul className="space-y-2">
              {picked.map((p) => (
                <li key={p.key} className="flex items-center gap-3 rounded-2xl bg-emerald-50 py-2 pr-2 pl-4">
                  <span className="flex-1 text-base font-bold text-marino">{p.title}</span>
                  <button
                    type="button"
                    onClick={() => toggle(p)}
                    aria-label={`Quitar ${p.title}`}
                    className="flex size-12 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-white hover:text-red-700"
                  >
                    <X className="size-6" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {state.error && (
          <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-base font-semibold text-red-800">
            {state.error}
          </p>
        )}

        {/* Barra fija sobre el menú del celular: el botón de enviar siempre a la vista. */}
        <div className="sticky bottom-24 z-20 rounded-3xl bg-white/90 p-2 shadow-lg backdrop-blur lg:bottom-6">
          <button type="submit" disabled={pending || picked.length === 0} className={`${buttonClass.bigGreen} disabled:opacity-50`}>
            <Send className="size-6" aria-hidden /> {pending ? "Enviando…" : `ENVIAR SOLICITUD${picked.length ? ` (${picked.length})` : ""}`}
          </button>
        </div>
      </section>
    </form>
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
