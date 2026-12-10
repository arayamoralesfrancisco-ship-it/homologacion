import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "./logo";

const POINTS = [
  "Nos cuentas tu necesidad en palabras simples.",
  "Nuestro equipo revisa tus antecedentes.",
  "Un profesional elabora y valida tus documentos.",
];

/** Pantallas de acceso: marca a la izquierda (escritorio), formulario a la derecha. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-marino p-12 text-white lg:flex">
        <Logo inverse />
        <div className="max-w-md space-y-6">
          <p className="text-3xl leading-tight font-semibold">Tu cumplimiento, nuestro compromiso.</p>
          <ul className="space-y-3 text-slate-200">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-esmeralda" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-slate-400">
          La revisión profesional acredita el trabajo realizado y su alcance; no reemplaza ni garantiza el resultado de una fiscalización.
        </p>
      </section>
      <section className="flex items-center justify-center bg-fondo px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <div className="rounded-2xl border border-borde bg-superficie p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-semibold text-marino">{title}</h1>
            {subtitle && <p className="mt-1 mb-6 text-sm text-slate-600">{subtitle}</p>}
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}
