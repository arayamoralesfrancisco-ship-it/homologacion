import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/current";
import { AuthShell } from "@/components/ui/auth-shell";
import { ActionForm } from "@/components/action-form";
import { inputClass } from "@/components/fields";
import { requestResetAction } from "./actions";

export const metadata: Metadata = { title: "¿Olvidaste tu contraseña? · Homologa Prevención" };

export default async function RecuperarPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <AuthShell title="¿Olvidaste tu contraseña?" subtitle="Escribe tu correo. Avisaremos al administrador de tu empresa para que te dé un enlace y crees una contraseña nueva.">
      <ActionForm action={requestResetAction} submitLabel="Pedir contraseña nueva" pendingLabel="Enviando…" big>
        <label className="block">
          <span className="text-base font-semibold text-slate-800">Tu correo</span>
          <input name="email" type="email" autoComplete="email" required className={inputClass} />
        </label>
      </ActionForm>
      <p className="mt-6 text-center">
        <Link href="/login" className="font-semibold text-slate-700 underline">Volver a iniciar sesión</Link>
      </p>
    </AuthShell>
  );
}
