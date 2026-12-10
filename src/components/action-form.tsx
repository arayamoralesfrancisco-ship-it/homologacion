"use client";

import { buttonClass } from "./ui/button";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";

export type FormState = { error?: string; ok?: string };

/** Formulario que muestra el error o la confirmación devuelta por la acción del servidor. */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Guardando…",
  className = "space-y-4",
  draftKey,
  big = false,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
  /** Si se indica, lo escrito se guarda en esta pestaña del navegador hasta enviarlo con éxito. */
  draftKey?: string;
  /** Botón grande de ancho completo (acción principal de la pantalla). */
  big?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const key = draftKey && `borrador:${draftKey}`;
  useEffect(() => {
    if (key && ref.current) restoreDraft(ref.current, key);
  }, [key]);
  useEffect(() => {
    if (key && state.ok) sessionStorage.removeItem(key);
  }, [key, state]);
  return (
    <form
      ref={ref}
      onInput={key ? (e) => saveDraft(e.currentTarget, key) : undefined}
      onChange={key ? (e) => saveDraft(e.currentTarget, key) : undefined}
      action={formAction}
      // Envío manual: así un error no borra lo que la persona ya escribió.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className={className}
    >
      {children}
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {state.ok}
        </p>
      )}
      <button type="submit" disabled={pending} className={big ? buttonClass.big : buttonClass.primary}>
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}

// shortcut: sessionStorage (solo esta pestaña) para no dejar datos personales en equipos compartidos; si se pide retomar otro día, guardar el borrador en el servidor.
function saveDraft(form: HTMLFormElement, key: string) {
  const entries: [string, string][] = [];
  for (const el of Array.from(form.elements) as HTMLInputElement[]) {
    if (!el.name || ["hidden", "password", "file", "submit"].includes(el.type)) continue;
    if ((el.type === "checkbox" || el.type === "radio") && !el.checked) continue;
    entries.push([el.name, el.value]);
  }
  try {
    sessionStorage.setItem(key, JSON.stringify(entries));
  } catch {}
}

function restoreDraft(form: HTMLFormElement, key: string) {
  let entries: [string, string][];
  try {
    entries = JSON.parse(sessionStorage.getItem(key) ?? "null");
  } catch {
    return;
  }
  if (!Array.isArray(entries)) return;
  const names = new Set(entries.map(([n]) => n));
  for (const el of Array.from(form.elements) as HTMLInputElement[]) {
    if (!el.name || !names.has(el.name) || ["hidden", "password", "file", "submit"].includes(el.type)) continue;
    const values = entries.filter(([n]) => n === el.name).map(([, v]) => v);
    if (el.type === "checkbox" || el.type === "radio") el.checked = values.includes(el.value);
    else el.value = values[0];
  }
}
