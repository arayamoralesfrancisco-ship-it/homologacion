export function DraftNotice() {
  return (
    <p
      role="note"
      className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <strong>Borrador.</strong> Este texto describe cómo funciona hoy la
      plataforma, pero aún no lo revisa un abogado. Debe revisarse y completarse
      (identidad del responsable, correo de contacto) antes de operar con datos
      reales o cobrar.
    </p>
  );
}
