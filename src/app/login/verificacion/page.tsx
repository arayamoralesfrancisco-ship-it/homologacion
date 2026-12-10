import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/ui/auth-shell";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Verificación · Homologa Prevención" };

export default async function VerificacionPage() {
  if (!(await cookies()).has("hs_mfa")) redirect("/login");
  return (
    <AuthShell
      title="Verificación en dos pasos"
      subtitle="Escribe el código de 6 dígitos que muestra tu aplicación de autenticación. Si no tienes el celular, usa uno de tus códigos de recuperación."
    >
      <VerifyForm />
    </AuthShell>
  );
}
