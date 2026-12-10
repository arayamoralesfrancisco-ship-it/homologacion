import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/server/auth/current";
import { AuthShell } from "@/components/ui/auth-shell";
import { Alert } from "@/components/ui/alert";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar · Homologa Prevención" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const listo = (await searchParams).listo;
  return (
    <AuthShell title="Ingresar" subtitle="Accede al expediente de tu organización.">
      {listo && (
        <div className="mb-4" role="status">
          <Alert tone="ok">{listo === "invitacion" ? "Listo. Ya puedes ingresar." : "Contraseña actualizada. Ingresa con la nueva."}</Alert>
        </div>
      )}
      <LoginForm />
      <p className="mt-4 text-sm text-slate-600">
        ¿Olvidaste tu contraseña? Pide al administrador de tu organización un enlace para crear una nueva.
      </p>
      <p className="mt-6 flex gap-4 border-t border-borde pt-4 text-sm text-slate-500">
        <Link href="/precios" className="hover:underline">Precios</Link>
        <Link href="/terminos" className="hover:underline">Términos</Link>
        <Link href="/privacidad" className="hover:underline">Privacidad</Link>
      </p>
    </AuthShell>
  );
}
