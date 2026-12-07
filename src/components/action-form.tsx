"use client";

import { startTransition, useActionState, type ReactNode } from "react";

export type FormState = { error?: string; ok?: string };

/** Formulario que muestra el error o la confirmación devuelta por la acción del servidor. */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Guardando…",
  className = "space-y-4",
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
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
      <button type="submit" disabled={pending} className="rounded-lg bg-slate-900 px-4 py-2.5 font-medium text-white disabled:opacity-60">
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
