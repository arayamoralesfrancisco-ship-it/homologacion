"use client";

import { useActionState } from "react";
import { confirmMfaAction, type MfaState } from "./actions";

export function MfaConfirm() {
  const [state, action, pending] = useActionState<MfaState, FormData>(
    confirmMfaAction,
    {},
  );
  if (state.codes) {
    return (
      <div className="space-y-3">
        <p
          role="status"
          className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {state.ok}
        </p>
        <p className="text-sm font-medium">
          Guarda estos códigos de recuperación en un lugar seguro. Cada uno
          sirve una vez si pierdes el celular. No se volverán a mostrar.
        </p>
        <ul className="grid grid-cols-2 gap-2 font-mono text-sm">
          {state.codes.map((c) => (
            <li key={c} className="rounded bg-slate-100 px-2 py-1">
              {c}
            </li>
          ))}
        </ul>
        <a
          href="/cuenta"
          className="inline-block rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
        >
          Ya los guardé
        </a>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm">
        <span className="font-medium text-slate-700">
          Código de 6 dígitos que muestra la aplicación
        </span>
        <input
          name="code"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="mt-1 w-40 rounded-lg border border-slate-300 px-3 py-2 tracking-widest"
        />
      </label>
      {state.error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white disabled:opacity-60"
      >
        {pending ? "Verificando…" : "Activar"}
      </button>
    </form>
  );
}
