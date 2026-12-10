/** Para qué necesita el cliente los documentos: define qué documentos de homologación le preparamos. */
export const MOTIVOS = {
  homologacion: "Homologarme o acreditarme con una mandante",
  obra: "Empezar un trabajo en una obra o faena",
  accidente: "Tuve un accidente o incidente",
  fiscalizacion: "Una fiscalización (Dirección del Trabajo, SEREMI o mutual)",
  ordenar: "Ordenar y poner al día mi empresa",
  contratistas: "Controlar a mis empresas contratistas",
} as const;
export type Motivo = keyof typeof MOTIVOS;

/** Solo los valores conocidos, sin repetir. */
export function parseMotivos(values: unknown[]): Motivo[] {
  return [...new Set(values.map(String))].filter((v): v is Motivo => v in MOTIVOS);
}

export type HomologacionInput = {
  motivos: Motivo[];
  isMandante: boolean;
  tareasCriticas: boolean; // escribió tareas o declaró tareas peligrosas
  entregaEpp: boolean | null;
  personas: number | null; // en la faena o, si no, en la empresa
};

/**
 * Documentos de homologación (HP-xx) que corresponden según las respuestas.
 * Las reglas son una propuesta: el prevencionista puede agregar o no entregar otros.
 */
export function homologacionFor(i: HomologacionInput): string[] {
  const m = (k: Motivo) => i.motivos.includes(k);
  const trabajo = m("obra") || m("homologacion");
  const gestion = m("homologacion") || m("fiscalizacion") || m("ordenar");
  const rules: [string, boolean][] = [
    ["HP-01", i.tareasCriticas], // AST de las tareas críticas
    ["HP-02", trabajo], // plan de seguridad de la obra
    ["HP-03", gestion], // matriz legal
    ["HP-04", i.entregaEpp === true || trabajo], // matriz de EPP por cargo
    ["HP-05", trabajo], // inspecciones
    ["HP-06", gestion], // capacitación anual
    ["HP-07", gestion || m("accidente")], // procedimiento de investigación
    ["HP-08", m("accidente")], // informe del accidente
    ["HP-09", m("homologacion")], // estadísticas de accidentabilidad
    ["HP-10", m("obra")], // charlas diarias
    ["HP-11", trabajo], // verificación de equipos
    ["HP-12", m("homologacion")], // informe de cumplimiento para la mandante
    ["HP-13", i.isMandante && m("contratistas")], // reglamento especial DS 76
    ["HP-14", i.isMandante && m("contratistas") && (i.personas === null || i.personas > 50)], // sistema de gestión DS 76
  ];
  return rules.filter(([, ok]) => ok).map(([code]) => code);
}
