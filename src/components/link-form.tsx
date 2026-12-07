"use client";

import { useActionState } from "react";
import type { FormState } from "./action-form";

type LinkState = FormState & { link?: string };

/** Formulario que, al terminar, muestra un enlace para copiar (invitaciones y restablecimientos). */
export function LinkForm({
  action,
  submitLabel,
  children,
  className,
}: {
  action: (s: LinkState, fd: FormData) => Promise<LinkState>;
  submitLabel: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState<LinkState, FormData>(action, {});
  return (
    <form action={formAction} className={className}>
      {children}
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state.link && (
        <div role="status" className="space-y-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          <p>{state.ok}</p>
          <input readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} className="w-full rounded border border-emerald-200 bg-white px-2 py-1 font-mono text-xs" />
          <button type="button" onClick={() => navigator.clipboard?.writeText(state.link!)} className="rounded border border-emerald-300 px-2 py-1 text-xs">
            Copiar enlace
          </button>
        </div>
      )}
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60">
        {pending ? "Procesando…" : submitLabel}
      </button>
    </form>
  );
}
