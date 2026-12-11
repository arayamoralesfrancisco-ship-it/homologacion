"use client";

import { useActionState, useRef, useState, type ReactNode } from "react";
import { Plus, Search, Send, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { inputClass } from "@/components/fields";
import { MUTUALS } from "@/lib/mutual";
import { A_MEDIDA, buscarDocumentos } from "@/lib/documentos";
import { submitRequestAction } from "../actions";

export type WizardProps = {
  organizationId: string;
  type: "mandante" | "contratista" | "subcontratista";
  profile: { economicActivity: string | null; dotacion: number | null; mutual: string | null };
};

type Picked = { key: string; value: string; title: string };

/**
 * Pedir documentos: una sola barra de búsqueda. El cliente busca, agrega a su lista solo lo que necesita
 * (puede quitar cualquiera) y envía. Si no encuentra un documento, lo agrega con el nombre que escribió.
 */
export function RequestWizard({ organizationId, type, profile }: WizardProps) {
  const [state, action, pending] = useActionState(submitRequestAction, {});
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Picked[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  const has = (key: string) => picked.some((p) => p.key === key);
  const results = buscarDocumentos(query).filter((d) => !has(d.code));
  const custom = query.trim();
  const customKey = `${A_MEDIDA}:${custom.toLowerCase()}`;
  const canAddCustom = custom.length >= 3 && !has(customKey);

  const add = (p: Picked) => {
    if (!has(p.key)) setPicked((list) => [...list, p]);
    setQuery("");
    searchRef.current?.focus();
  };
  const addCustom = () => add({ key: customKey, value: `${A_MEDIDA}:${custom}`, title: custom });

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="organizationId" value={organizationId} />
      {picked.map((p) => (
        <input key={p.key} type="hidden" name="doc" value={p.value} />
      ))}

      <section className="space-y-3">
        <label htmlFor="buscar" className="block text-3xl font-extrabold text-marino">
          ¿Qué documento necesitas?
        </label>
        <p className="text-lg text-slate-600">Escribe el nombre y toca el que necesitas. Puedes agregar todos los que quieras.</p>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-6 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            id="buscar"
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Enter agrega el primer resultado (o el nombre escrito) en vez de enviar el formulario.
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (results[0]) add({ key: results[0].code, value: results[0].code, title: results[0].title });
              else if (canAddCustom) addCustom();
            }}
            placeholder="Ejemplo: matriz, procedimiento, reglamento interno"
            autoComplete="off"
            className={`${inputClass} !mt-0 min-h-16 pl-13 text-lg`}
          />
        </div>

        {custom && (
          <ul className="space-y-2" aria-label="Resultados de la búsqueda">
            {results.map((d) => (
              <li key={d.code}>
                <button
                  type="button"
                  onClick={() => add({ key: d.code, value: d.code, title: d.title })}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-marino/15 bg-white px-4 py-3 text-left text-base font-bold text-marino hover:border-esmeralda"
                >
                  <Plus className="size-6 shrink-0 text-esmeralda" aria-hidden />
                  {d.title}
                </button>
              </li>
            ))}
            {canAddCustom && (
              <li>
                <button
                  type="button"
                  onClick={addCustom}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 border-dashed border-marino/25 bg-white px-4 py-3 text-left text-base text-marino hover:border-esmeralda"
                >
                  <Plus className="size-6 shrink-0 text-slate-500" aria-hidden />
                  <span>
                    {results.length ? "¿No es ninguno? " : "No está en la lista. "}Pedir «<strong>{custom}</strong>»
                  </span>
                </button>
              </li>
            )}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-3xl border-2 border-borde bg-white p-5" aria-live="polite">
        <h2 className="text-2xl font-extrabold text-marino">Documentos seleccionados · {picked.length}</h2>
        {picked.length === 0 ? (
          <p className="text-lg text-slate-600">Aún no agregas documentos. Búscalos arriba.</p>
        ) : (
          <ul className="space-y-2">
            {picked.map((p) => (
              <li key={p.key} className="flex items-center gap-3 rounded-2xl bg-emerald-50 py-2 pr-2 pl-4">
                <span className="flex-1 text-base font-bold text-marino">{p.title}</span>
                <button
                  type="button"
                  onClick={() => setPicked((list) => list.filter((x) => x.key !== p.key))}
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

      <section className="space-y-5">
        <header>
          <h2 className="text-2xl font-extrabold text-marino">Datos de tu empresa</h2>
          <p className="mt-1 text-lg text-slate-600">Para que tus documentos salgan con tus datos. Si no sabes, déjalo en blanco.</p>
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
      </section>

      {state.error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-base font-semibold text-red-800">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending || picked.length === 0} className={`${buttonClass.bigGreen} disabled:opacity-50`}>
        <Send className="size-6" aria-hidden /> {pending ? "Enviando…" : "ENVIAR SOLICITUD"}
      </button>
      {picked.length === 0 && <p className="text-center text-base text-slate-500">Agrega al menos un documento para enviar.</p>}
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
