import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { toneStyle, type Tone } from "./status-pill";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-borde bg-superficie p-5 ${className}`}>{children}</section>;
}

/** Cifra con etiqueta. Solo con datos reales: si no hay datos, usar EmptyState. */
export function SummaryCard({ value, label, href, tone = "neutral" }: { value: number; label: string; href: string; tone?: Tone }) {
  const { cls, Icon } = toneStyle[tone];
  return (
    <Link href={href} className={`flex min-h-11 items-center gap-3 rounded-2xl border p-4 transition-shadow hover:shadow-sm ${cls}`}>
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="tabular text-3xl font-semibold">{value}</span>
      <span className="flex-1">{label}</span>
      <ArrowRight className="size-4 shrink-0 opacity-60" aria-hidden />
    </Link>
  );
}

/** Tarjeta de acción prioritaria: el siguiente paso útil para la persona. */
export function NextStepCard({ title, description, href, cta }: { title: string; description: ReactNode; href: string; cta: string }) {
  return (
    <section className="rounded-2xl bg-marino p-5 text-white sm:p-6">
      <p className="text-xs font-semibold tracking-wide text-esmeralda uppercase">Siguiente paso</p>
      <h2 className="mt-1 text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-slate-200">{description}</p>
      <Link
        href={href}
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-esmeralda px-4 text-sm font-semibold text-marino hover:bg-emerald-400"
      >
        {cta} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

/** Estado vacío: explica qué podrá hacer la persona y qué falta. */
export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-superficie px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-slate-100 text-marino">
        <Icon className="size-6" aria-hidden />
      </span>
      <h2 className="mt-4 font-semibold text-marino">{title}</h2>
      <div className="mt-2 max-w-md space-y-2 text-sm text-slate-600">{children}</div>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}

/** Etiqueta para secciones aún no construidas. */
export function SoonTag() {
  return <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">Próximamente</span>;
}
