import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Verificación · Homologación" };

export default async function VerificacionPage() {
  if (!(await cookies()).has("hs_mfa")) redirect("/login");
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Verificación en dos pasos</h1>
        <p className="mt-1 mb-6 text-sm text-slate-500">
          Escribe el código de 6 dígitos que muestra tu aplicación de autenticación. Si no tienes el celular, usa uno de tus códigos de recuperación.
        </p>
        <VerifyForm />
      </div>
    </main>
  );
}
