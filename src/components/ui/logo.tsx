import { ShieldCheck } from "lucide-react";

/** Marca: escudo (protección) + nombre. `inverse` para fondos marino. */
export function Logo({ inverse = false, compact = false }: { inverse?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-esmeralda text-marino">
        <ShieldCheck className="size-5" aria-hidden />
      </span>
      <span className={`${compact ? "sr-only sm:not-sr-only" : ""} ${inverse ? "text-white" : "text-marino"}`}>
        Homologa <span className={inverse ? "text-esmeralda" : "text-emerald-700"}>Prevención</span>
      </span>
    </span>
  );
}
