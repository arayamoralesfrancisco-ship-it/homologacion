import type { ReactNode } from "react";
import { toneStyle, type Tone } from "./status-pill";

/** Mensaje de ayuda o aviso. Tono informativo por defecto: sin alarmismo. */
export function Alert({ tone = "info", title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  const { cls, Icon } = toneStyle[tone];
  return (
    <div role="note" className={`flex gap-3 rounded-xl border p-4 text-sm ${cls}`}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
