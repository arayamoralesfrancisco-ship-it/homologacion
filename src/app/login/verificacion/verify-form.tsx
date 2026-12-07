"use client";

import Link from "next/link";
import { useActionState } from "react";
import { verifyCodeAction, type LoginState } from "../actions";

export function VerifyForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(verifyCodeAction, {});
  if (state.expired) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
        <Link href="/login" className="block w-full rounded-lg bg-slate-900 px-4 py-2.5 text-center font-medium text-white">
          Volver a ingresar
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Código</span>
        <input
          name="code"
          inputMode="text"
          autoComplete="one-time-code"
          required
          autoFocus
          maxLength={11}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-lg tracking-widest focus:border-slate-900 focus:outline-none"
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="w-full rounded-lg bg-slate-900 px-4 py-2.5 font-medium text-white disabled:opacity-60">
        {pending ? "Verificando…" : "Verificar"}
      </button>
    </form>
  );
}
