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
        <section className="mt-6 text-center">
          <Link href="/registro" className={`${buttonClass.bigGreen} latido`}>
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
      <p className="mt-4 text-center">
        <Link href="/recuperar" className="text-base font-semibold text-slate-700 underline">¿Olvidaste tu contraseña?</Link>
      </p>
      <p className="mt-6 flex justify-center gap-4 border-t border-borde pt-4 text-sm text-slate-500">
        <Link href="/precios" className="hover:underline">Precios</Link>
        <Link href="/terminos" className="hover:underline">Términos</Link>
        <Link href="/privacidad" className="hover:underline">Privacidad</Link>
      </p>
    </AuthShell>
  );
}
