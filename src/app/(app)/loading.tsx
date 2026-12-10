// Esqueleto mientras el servidor consulta la base de datos (todas las vistas de esta área cargan datos reales).
export default function Loading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando…</span>
      <div className="h-8 w-56 rounded-lg bg-slate-200" />
      <div className="h-32 rounded-2xl bg-slate-200" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-20 rounded-2xl bg-slate-200" />
        <div className="h-20 rounded-2xl bg-slate-200" />
      </div>
    </div>
  );
}
