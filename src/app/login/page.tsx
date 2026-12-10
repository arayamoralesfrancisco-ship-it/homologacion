import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { getCurrentUser } from "@/server/auth/current";
import { AuthShell } from "@/components/ui/auth-shell";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Inicia sesión · Homologa Prevención" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const listo = (await searchParams).listo;
  return (
    <AuthShell
      title="Inicia sesión"
      below={
        <section className="mt-6 rounded-3xl bg-marino p-6 text-center text-white shadow-lg sm:p-8">
          <p className="text-2xl font-extrabold">¿No tienes cuenta?</p>
          <p className="mt-1 mb-5 text-slate-200">Crea la cuenta de tu empresa en pocos minutos.</p>
          <Link href="/registro" className={buttonClass.bigGreen}>
            <UserPlus className="size-6" aria-hidden /> Regístrate aquí
          </Link>
        </section>
      }
    >
      {listo && (
        <div className="mb-4" role="status">
          <Alert tone="ok">{listo === "invitacion" ? "Listo. Ya puedes ingresar." : "Contraseña actualizada. Ingresa con la nueva."}</Alert>
        </div>
      )}
      <LoginForm />
      <p className="mt-4 text-center text-sm text-slate-600">
        ¿Olvidaste tu contraseña? Pide al administrador de tu empresa un enlace para crear una nueva.
      </p>
      <p className="mt-6 flex justify-center gap-4 border-t border-borde pt-4 text-sm text-slate-500">
        <Link href="/precios" className="hover:underline">Precios</Link>
        <Link href="/terminos" className="hover:underline">Términos</Link>
        <Link href="/privacidad" className="hover:underline">Privacidad</Link>
      </p>
    </AuthShell>
  );
}
