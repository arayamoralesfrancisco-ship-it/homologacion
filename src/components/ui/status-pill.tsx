import { CheckCircle2, AlertTriangle, XCircle, Clock, Circle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Semáforo accesible: color + ícono + texto. Nunca depende solo del color. */
export type Tone = "ok" | "warn" | "danger" | "info" | "neutral";

export const toneStyle: Record<Tone, { cls: string; Icon: LucideIcon }> = {
  ok: { cls: "border-emerald-200 bg-emerald-50 text-emerald-800", Icon: CheckCircle2 },
  warn: { cls: "border-amber-200 bg-amber-50 text-amber-900", Icon: AlertTriangle },
  danger: { cls: "border-red-200 bg-red-50 text-red-800", Icon: XCircle },
  info: { cls: "border-sky-200 bg-sky-50 text-sky-800", Icon: Clock },
  neutral: { cls: "border-slate-200 bg-slate-100 text-slate-700", Icon: Circle },
};

export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const { cls, Icon } = toneStyle[tone];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${cls}`}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {children}
    </span>
  );
}
