import type { Outcome } from "@/server/catalog/engine";

const styles: Record<Outcome, string> = {
  APLICA: "bg-emerald-50 text-emerald-800",
  NO_APLICA: "bg-slate-100 text-slate-600",
  REVISION: "bg-amber-50 text-amber-800",
};
const labels: Record<Outcome, string> = { APLICA: "Aplica", NO_APLICA: "No aplica", REVISION: "Requiere revisión" };

export function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles[outcome]}`}>{labels[outcome]}</span>;
}
