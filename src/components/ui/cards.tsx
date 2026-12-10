import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-borde bg-superficie p-5 ${className}`}>{children}</section>;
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
