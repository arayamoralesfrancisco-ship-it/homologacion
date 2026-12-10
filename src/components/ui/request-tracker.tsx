import { Check } from "lucide-react";

const STEPS = ["Recibida", "Tu prevencionista la está preparando", "Lista para descargar"];

/**
 * Seguimiento tipo encomienda: en qué paso va la solicitud.
 * Con entregas parciales, el paso 2 muestra cuántos documentos ya están listos.
 */
export function RequestTracker({ status, ready, total }: { status: string; ready: number; total: number }) {
  const current = status === "ENTREGADA" ? 2 : 1;
  const waiting = status === "INFORMACION_PENDIENTE";
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Avance de tu solicitud">
      {STEPS.map((label, i) => {
        const done = i < current || (i === 2 && current === 2);
        const now = i === current && current !== 2;
        return (
          <li key={label} className="flex flex-col items-center text-center" aria-current={now ? "step" : undefined}>
            <span className="flex w-full items-center">
              <span className={`h-1 flex-1 rounded ${i === 0 ? "invisible" : i <= current ? "bg-esmeralda" : "bg-slate-200"}`} />
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${
                  done ? "border-esmeralda bg-esmeralda text-marino" : now ? (waiting ? "border-amber-500 bg-amber-100 text-amber-900" : "border-marino bg-white text-marino") : "border-slate-300 bg-white text-slate-400"
                }`}
              >
                {done ? <Check className="size-5" aria-hidden /> : i + 1}
              </span>
              <span className={`h-1 flex-1 rounded ${i === 2 ? "invisible" : i < current ? "bg-esmeralda" : "bg-slate-200"}`} />
            </span>
            <span className={`mt-2 text-sm leading-tight ${now || (done && i === 2) ? "font-bold text-marino" : "text-slate-600"}`}>
              {now && waiting ? "Necesitamos un dato tuyo" : label}
              {now && !waiting && total > 0 && ready > 0 && <span className="block text-xs font-semibold text-emerald-700">{ready} de {total} listos</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
