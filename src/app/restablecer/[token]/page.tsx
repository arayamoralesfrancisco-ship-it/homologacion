import type { Metadata } from "next";
import Link from "next/link";
import { getPasswordReset } from "@/server/admin";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { resetPasswordAction } from "../../invitacion/actions";

export const metadata: Metadata = { title: "Nueva contraseña · Homologa Prevención", referrer: "no-referrer" };
const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2";

export default async function RestablecerPage({ params }: PageProps<"/restablecer/[token]">) {
  const { token } = await params;
  const r = await getPasswordReset(token);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        {!r ? (
          <>
            <h1 className="text-xl font-semibold">Enlace no válido</h1>
            <p className="mt-2 text-sm text-slate-600">El enlace venció o ya se usó. Pide uno nuevo en <Link href="/recuperar" className="underline">¿Olvidaste tu contraseña?</Link></p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Define una contraseña nueva</h1>
            <p className="mt-1 mb-6 text-sm text-slate-600">{r.email}</p>
            <ActionForm action={resetPasswordAction} submitLabel="Guardar contraseña" className="space-y-3">
              <input type="hidden" name="token" value={token} />
              <Field label="Contraseña nueva" hint="Al menos 12 caracteres. Puedes usar una frase.">
                <input name="password" type="password" required minLength={12} autoComplete="new-password" className={input} />
              </Field>
              <Field label="Repite la contraseña">
                <input name="confirm" type="password" required minLength={12} autoComplete="new-password" className={input} />
              </Field>
            </ActionForm>
          </>
        )}
      </div>
    </main>
  );
}
