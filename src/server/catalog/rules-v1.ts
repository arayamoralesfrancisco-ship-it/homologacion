import type { Rule } from "./engine";

/**
 * Mapeo aprobado por el dueño el 2026-12-07 (docs/DISENO_03_CATALOGO.md, punto 6).
 * Cambiar una regla aprobada exige una versión nueva del requisito.
 */

type Level = "EMPRESA" | "TRABAJADOR" | "ASIGNACION";
type Type = "LEGAL" | "CONTRACTUAL";

export type RuleSpec = {
  level: Level;
  types: Type[];
  rule: Rule;
  explanation: string;
  needsProfessionalReview?: boolean;
  reviewNote?: string;
};

const vinculo: Rule = { tipo: "igual", hecho: "trabajador.vinculo", valor: "CONTRATO_TRABAJO", siDistinto: "REVISION" };
const vinculoExpl = "Aplica a trabajadores con contrato de trabajo; con otro tipo de vínculo, requiere revisión.";
const siempre: Rule = { tipo: "siempre" };
const genericRef = "La referencia legal del original es genérica; un profesional debe precisarla.";

export const CHECKLIST_INGRESO_RULES: Record<string, RuleSpec> = {
  "CI-01": { level: "TRABAJADOR", types: ["LEGAL"], rule: vinculo, explanation: vinculoExpl },
  "CI-02": { level: "TRABAJADOR", types: ["LEGAL"], rule: vinculo, explanation: vinculoExpl },
  "CI-03": { level: "TRABAJADOR", types: ["LEGAL"], rule: vinculo, explanation: vinculoExpl },
  "CI-04": { level: "TRABAJADOR", types: ["LEGAL"], rule: vinculo, explanation: vinculoExpl },
  "CI-05": { level: "TRABAJADOR", types: ["LEGAL"], rule: vinculo, explanation: vinculoExpl },
  "CI-06": { level: "TRABAJADOR", types: ["LEGAL"], rule: vinculo, explanation: vinculoExpl },
  "CI-07": {
    level: "TRABAJADOR", types: ["LEGAL"], rule: vinculo, explanation: vinculoExpl,
    needsProfessionalReview: true, reviewNote: genericRef,
  },
  "CI-08": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se verifica siempre (adhesión de la empresa a la Ley 16.744)." },
  "CI-09": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se exige siempre, antes de iniciar las tareas." },
  "CI-10": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se exige siempre." },
  "CI-11": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se exige siempre." },
  "CI-12": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se exige siempre." },
  "CI-13": {
    level: "TRABAJADOR", types: ["LEGAL"],
    rule: { tipo: "hecho", hecho: "asignacion.requiereEpp", siFalso: "NO_APLICA" },
    explanation: "Aplica si la tarea requiere EPP; sin el dato, requiere revisión.",
  },
  "CI-14": {
    level: "TRABAJADOR", types: ["LEGAL"],
    rule: { tipo: "hecho", hecho: "asignacion.requiereEpp", siFalso: "NO_APLICA" },
    explanation: "Aplica si la tarea requiere EPP; sin el dato, requiere revisión.",
  },
  "CI-15": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se exige siempre." },
  "CI-16": {
    level: "ASIGNACION", types: ["LEGAL"],
    rule: { tipo: "hecho", hecho: "asignacion.requiereAptitudEspecial", siFalso: "NO_APLICA" },
    explanation: "Solo si la tarea exige aptitud o requisitos especiales; sin el dato, requiere revisión (nunca automático).",
    needsProfessionalReview: true, reviewNote: genericRef,
  },
  "CI-17": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se exige siempre." },
  "CI-18": {
    level: "ASIGNACION", types: ["LEGAL", "CONTRACTUAL"],
    rule: { tipo: "hecho", hecho: "asignacion.esAsignacionAFaena", siFalso: "NO_APLICA" },
    explanation: "Aplica a toda asignación a faena u obra; cada mandante puede agregar sus reglas propias.",
  },
  "CI-19": {
    level: "ASIGNACION", types: ["LEGAL"],
    rule: { tipo: "hecho", hecho: "asignacion.operaEquiposOVehiculos", siFalso: "NO_APLICA" },
    explanation: "Aplica si el trabajador opera equipos o vehículos; sin el dato, requiere revisión.",
    needsProfessionalReview: true, reviewNote: genericRef,
  },
  "CI-20": {
    level: "TRABAJADOR", types: ["LEGAL"], rule: { tipo: "depende", codigo: "DL-02" },
    explanation: "Aplica si el Reglamento Interno (RIOHS) de la empresa es exigible (DL-02).",
  },
  "CI-21": {
    level: "ASIGNACION", types: ["LEGAL"],
    rule: { tipo: "evento", evento: "CAMBIO_TAREA", descripcion: "un cambio de tarea, proceso, tecnología o sustancia" },
    explanation: "No se pide al ingreso: se activa ante un cambio de tarea, proceso, tecnología o sustancia.",
  },
  "CI-22": {
    level: "ASIGNACION", types: ["LEGAL"],
    rule: { tipo: "hecho", hecho: "asignacion.tareasCriticas", siFalso: "NO_APLICA" },
    explanation: "Aplica si hay tareas críticas (altura, izaje, espacio confinado u otras); sin el dato, requiere revisión.",
    needsProfessionalReview: true, reviewNote: genericRef,
  },
  "CI-23": { level: "TRABAJADOR", types: ["LEGAL"], rule: siempre, explanation: "Se exige siempre." },
};

const empresa = (rule: Rule, explanation: string, extra: Partial<RuleSpec> = {}): RuleSpec => ({
  level: "EMPRESA", types: ["LEGAL"], rule, explanation, ...extra,
});
function hecho(h: Extract<Rule, { tipo: "hecho" }>["hecho"]): Rule {
  return { tipo: "hecho", hecho: h, siFalso: "NO_APLICA" };
}

export const DOCUMENTOS_LEGALES_RULES: Record<string, RuleSpec> = {
  "DL-01": empresa(siempre, "Se exige siempre."),
  "DL-02": empresa({ tipo: "umbral", hecho: "empresa.dotacion", parametro: "umbral_riohs" },
    "Depende de la dotación; el umbral se confirma con fuente oficial. Mientras tanto, requiere revisión."),
  "DL-03": empresa({ tipo: "depende", codigo: "DL-02" }, "Aplica si el RIOHS es exigible (DL-02)."),
  "DL-04": empresa(siempre, "Se exige siempre."),
  "DL-05": empresa(siempre, "Se exige siempre."),
  "DL-06": empresa(siempre, "Se exige siempre."),
  "DL-07": empresa({ tipo: "revision", motivo: "Depende de las características y riesgos del lugar de trabajo; lo evalúa un profesional." },
    "Según riesgos del lugar: requiere revisión profesional."),
  "DL-08": empresa({ tipo: "revision", motivo: "Su aplicabilidad depende de exigencias del DS 44; lo evalúa un profesional." },
    "Según el DS 44: requiere revisión profesional."),
  "DL-09": empresa(hecho("empresa.tareasConProcedimiento"), "Aplica si hay tareas que requieren procedimiento de trabajo seguro."),
  "DL-10": empresa(hecho("empresa.entregaEpp"), "Aplica si la empresa entrega EPP."),
  "DL-11": empresa(hecho("empresa.entregaEpp"), "Aplica si la empresa entrega EPP."),
  "DL-12": empresa(hecho("empresa.tieneTrabajadores"), "Aplica si la empresa tiene trabajadores."),
  "DL-13": empresa(hecho("empresa.tieneTrabajadores"), "Aplica si la empresa tiene trabajadores."),
  "DL-14": empresa(hecho("empresa.tieneTrabajadores"), "Aplica si la empresa tiene trabajadores."),
  "DL-15": empresa(siempre, "Se exige siempre; se completa cuando ocurren eventos."),
  "DL-16": empresa(siempre, "Se exige siempre."),
  "DL-17": empresa(hecho("empresa.tieneExposiciones"), "Aplica si hay exposiciones con protocolos aplicables."),
  "DL-18": empresa({ tipo: "umbral", hecho: "empresa.dotacion", parametro: "umbral_comite_paritario" },
    "Depende de la dotación; el umbral se confirma con fuente oficial. Mientras tanto, requiere revisión."),
  "DL-19": empresa({ tipo: "umbral", hecho: "empresa.dotacion", parametro: "umbral_delegado_sst" },
    "Según el DS 44; el criterio se confirma con fuente oficial. Mientras tanto, requiere revisión."),
  "DL-20": empresa({ tipo: "umbral", hecho: "empresa.dotacion", parametro: "umbral_depto_prevencion" },
    "Depende de la dotación o riesgo; el umbral se confirma con fuente oficial. Mientras tanto, requiere revisión."),
  "DL-21": empresa(hecho("empresa.tieneTrabajadoresDependientes"), "Aplica si la empresa tiene trabajadores con contrato de trabajo."),
  "DL-22": empresa(hecho("empresa.tieneTrabajadoresDependientes"), "Aplica si la empresa tiene trabajadores con contrato de trabajo."),
  "DL-23": empresa(hecho("empresa.tieneTrabajadoresDependientes"), "Aplica si la empresa tiene trabajadores con contrato de trabajo."),
  "DL-24": empresa(hecho("empresa.tieneTrabajadoresDependientes"), "Aplica si la empresa tiene trabajadores con contrato de trabajo."),
  "DL-25": empresa(hecho("empresa.tieneTrabajadoresDependientes"), "Aplica si la empresa tiene trabajadores con contrato de trabajo."),
  "DL-26": empresa(hecho("empresa.cargosRequierenLicencias"), "Aplica si algún cargo requiere licencias o competencias especiales.",
    { needsProfessionalReview: true, reviewNote: genericRef }),
  "DL-27": empresa(hecho("empresa.agentesRiesgo"), "Aplica si hay agentes de riesgo presentes (ruido, TMERT, UV, sílice, etc.).",
    { needsProfessionalReview: true, reviewNote: genericRef }),
  "DL-28": empresa(hecho("empresa.regimenSubcontratacion"), "Aplica si hay régimen de subcontratación."),
  "DL-29": empresa(hecho("empresa.usaSustanciasQuimicas"), "Aplica si se usan sustancias o productos químicos."),
};

/** Umbrales legales: sin valor ni confirmación hasta que un profesional los valide con fuente oficial. */
export const PARAMETERS_V1 = [
  { key: "umbral_riohs", label: "dotación desde la cual el RIOHS es obligatorio" },
  { key: "umbral_comite_paritario", label: "dotación desde la cual se exige Comité Paritario" },
  { key: "umbral_delegado_sst", label: "criterio para Delegado de Seguridad y Salud en el Trabajo" },
  { key: "umbral_depto_prevencion", label: "dotación desde la cual se exige Departamento de Prevención" },
];

/** Requisitos relacionados entre hojas (no son duplicados). */
export const LINKS_V1: [string, string][] = [
  ["CI-01", "DL-21"], ["CI-02", "DL-22"], ["CI-05", "DL-23"], ["CI-08", "DL-16"],
  ["CI-09", "DL-12"], ["CI-10", "DL-12"], ["CI-11", "DL-05"], ["CI-12", "DL-09"],
  ["CI-13", "DL-10"], ["CI-13", "DL-11"], ["CI-14", "DL-10"], ["CI-14", "DL-11"],
  ["CI-15", "DL-14"], ["CI-18", "DL-13"], ["CI-19", "DL-26"], ["CI-22", "DL-26"],
  ["CI-20", "DL-02"], ["CI-20", "DL-03"],
];
