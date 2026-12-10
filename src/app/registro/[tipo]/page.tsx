import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/server/auth/current";
import { Logo } from "@/components/ui/logo";
import { ActionForm } from "@/components/action-form";
import { Field, TextInput } from "@/components/fields";
import { CLIENT_OPTIONS } from "../types";
import { registerAction } from "../actions";

export const metadata: Metadata = { title: "Crea tu cuenta · Homologa Prevención" };

export default async function RegistroTipoPage({ params }: PageProps<"/registro/[tipo]">) {
  if (await getCurrentUser()) redirect("/");
  const { tipo } = await params;
  const option = CLIENT_OPTIONS.find((o) => o.type === tipo);
  if (!option) notFound();
  const Icon = option.icon;
  return (
    <main className="min-h-dvh bg-fondo px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl space-y-6">
        <Logo />
        <Link href="/registro" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-marino">
          <ArrowLeft className="size-5" aria-hidden /> Cambiar opción
        </Link>
        <header className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-marino text-esmeralda">
            <Icon className="size-9" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-bold tracking-widest text-emerald-700 uppercase">Paso 2 de 2 · {option.title}</p>
            <h1 className="text-3xl leading-tight font-extrabold text-marino sm:text-4xl">Crea tu cuenta</h1>
          </div>
        </header>
        <div className="rounded-3xl border border-borde bg-white p-6 shadow-lg sm:p-8">
          <ActionForm action={registerAction} submitLabel="Crear mi cuenta" pendingLabel="Creando tu cuenta…" big>
            <input type="hidden" name="type" value={option.type} />
            <fieldset className="space-y-4">
              <legend className="mb-2 text-xl font-extrabold text-marino">Tu empresa</legend>
              <Field label="Nombre de la empresa" hint="Como aparece en el SII. Ejemplo: Montajes del Norte SpA">
                <TextInput name="legalName" required minLength={3} autoComplete="organization" />
              </Field>
              <Field label="RUT de la empresa" hint="Ejemplo: 76.123.456-7">
                <TextInput name="rut" required inputMode="text" autoComplete="off" />
              </Field>
            </fieldset>
            <fieldset className="space-y-4 pt-2">
              <legend className="mb-2 text-xl font-extrabold text-marino">Tus datos</legend>
              <Field label="Tu nombre y apellido">
                <TextInput name="name" required minLength={3} autoComplete="name" />
              </Field>
              <Field label="Tu correo" hint="Con este correo vas a iniciar sesión.">
                <TextInput name="email" type="email" required autoComplete="email" />
              </Field>
              <Field label="Crea una contraseña" hint="Al menos 12 caracteres. Puedes usar una frase, por ejemplo: mi empresa cumple 2027">
                <TextInput name="password" type="password" required minLength={12} autoComplete="new-password" />
              </Field>
              <Field label="Repite la contraseña">
                <TextInput name="confirm" type="password" required minLength={12} autoComplete="new-password" />
              </Field>
            </fieldset>
            <label className="flex min-h-11 items-start gap-3 text-base">
              <input type="checkbox" name="terms" required className="mt-1 size-6 shrink-0 accent-marino" />
              <span>
                Acepto los{" "}
                <Link href="/terminos" target="_blank" className="font-semibold underline">
                  términos
                </Link>{" "}
                y la{" "}
                <Link href="/privacidad" target="_blank" className="font-semibold underline">
                  política de privacidad
                </Link>
                .
              </span>
            </label>
          </ActionForm>
        </div>
        <p className="text-center text-lg">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-bold text-marino underline">
            Inicia sesión
          </Link>
        </p>
      </div>
    </main>
  );
}
