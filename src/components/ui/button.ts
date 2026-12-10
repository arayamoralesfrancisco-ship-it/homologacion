// Clases de botón para <button> y <Link>. Altura mínima 44 px (táctil); `big*` para la acción principal de una pantalla.
const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";
const big =
  "inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-6 text-lg font-bold tracking-wide uppercase shadow-sm transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60";

export const buttonClass = {
  primary: `${base} bg-marino text-white hover:bg-marino-700`,
  secondary: `${base} border border-borde bg-white text-marino hover:bg-slate-50`,
  ghost: `${base} text-slate-700 hover:bg-slate-100`,
  big: `${big} bg-marino text-white hover:bg-marino-700`,
  bigGreen: `${big} bg-esmeralda text-marino hover:bg-emerald-400`,
} as const;
