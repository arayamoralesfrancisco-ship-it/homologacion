import type { Metadata } from "next";
import { getInvitation } from "@/server/admin";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { roleLabel } from "@/components/labels";
import { acceptInvitationAction } from "../actions";

export const metadata: Metadata = { title: "Invitación · Homologa Prevención", referrer: "no-referrer" };
const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2";

export default async function InvitacionPage({ params }: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  const inv = await getInvitation(token);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        {!inv ? (
          <>
            <h1 className="text-xl font-semibold">Invitación no válida</h1>
            <p className="mt-2 text-sm text-slate-600">El enlace venció, ya se usó o fue anulado. Pide una nueva invitación al administrador de tu empresa.</p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Te invitaron a {inv.organization}</h1>
            <p className="mt-1 mb-6 text-sm text-slate-600">
              Como {roleLabel[inv.role].toLowerCase()} · {inv.email}
            </p>
            <ActionForm action={acceptInvitationAction} submitLabel="Aceptar invitación" className="space-y-3">
              <input type="hidden" name="token" value={token} />
              {inv.hasAccount ? (
                <Field label="Tu contraseña actual" hint="Ya tienes una cuenta con este correo. Confirma que eres tú.">
                  <input name="password" type="password" required autoComplete="current-password" className={input} />
                </Field>
              ) : (
                <>
                  <Field label="Tu nombre">
                    <input name="name" defaultValue={inv.name} required className={input} />
                  </Field>
                  <Field label="Crea una contraseña" hint="Al menos 12 caracteres. Puedes usar una frase.">
                    <input name="password" type="password" required minLength={12} autoComplete="new-password" className={input} />
                  </Field>
                  <Field label="Repite la contraseña">
                    <input name="confirm" type="password" required minLength={12} autoComplete="new-password" className={input} />
                  </Field>
                </>
              )}
            </ActionForm>
          </>
        )}
      </div>
    </main>
  );
}
