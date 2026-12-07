import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/current";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar · Homologación" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/");
  const listo = (await searchParams).listo;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Ingresar</h1>
        <p className="mt-1 mb-6 text-sm text-slate-500">
          Gestión de cumplimiento y homologación
        </p>
        {listo && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            {listo === "invitacion"
              ? "Listo. Ya puedes ingresar."
              : "Contraseña actualizada. Ingresa con la nueva."}
          </p>
        )}
        <LoginForm />
        <p className="mt-4 text-xs text-slate-500">
          ¿Olvidaste tu contraseña? Pide al administrador de tu empresa un
          enlace para crear una nueva.
        </p>
        <p className="mt-4 flex gap-3 text-xs text-slate-500">
          <Link href="/precios" className="hover:underline">
            Precios
          </Link>
          <Link href="/terminos" className="hover:underline">
            Términos
          </Link>
          <Link href="/privacidad" className="hover:underline">
            Privacidad
          </Link>
        </p>
      </div>
    </main>
  );
}
