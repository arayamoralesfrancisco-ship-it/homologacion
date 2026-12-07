/** Inicio del día en UTC (las fechas de documentos se guardan como fecha sin hora). */
export function startOfToday(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function addDays(d: Date, days: number) {
  return new Date(d.getTime() + days * 86400000);
}
