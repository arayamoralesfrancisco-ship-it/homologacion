import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/current";
import { Logo } from "@/components/ui/logo";
import { BigTile } from "@/components/ui/big-tile";
import { CLIENT_OPTIONS } from "./types";

export const metadata: Metadata = { title: "Regístrate · Homologa Prevención" };

export default async function RegistroPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="min-h-dvh bg-fondo px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-8">
        <Link href="/login" aria-label="Volver a iniciar sesión">
          <Logo />
        </Link>
        <header className="space-y-2">
          <p className="text-sm font-bold tracking-widest text-emerald-700 uppercase">Paso 1 de 2</p>
          <h1 className="text-4xl leading-tight font-extrabold text-marino sm:text-5xl">¿Cómo te vas a registrar?</h1>
          <p className="text-lg text-slate-600">Elige la opción que describe a tu empresa.</p>
        </header>
        <ul className="space-y-4">
          {CLIENT_OPTIONS.map((o) => (
            <li key={o.type}>
              <BigTile href={`/registro/${o.type}`} icon={o.icon} title={o.title} description={o.description} palette={o.palette} />
            </li>
          ))}
        </ul>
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
