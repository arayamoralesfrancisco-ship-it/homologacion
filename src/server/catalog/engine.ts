/**
 * Motor de aplicabilidad (puro: no consulta la base, fácil de probar).
 *
 * Cada regla responde APLICA, NO_APLICA o REVISION, siempre con una explicación.
 * Principio: si falta un dato, el resultado es REVISION — nunca NO_APLICA.
 */

export type Outcome = "APLICA" | "NO_APLICA" | "REVISION";

/** Datos que el sistema conoce o pregunta. `undefined` = no se sabe todavía. */
export type Facts = {
  empresa?: {
    dotacion?: number;
    tieneTrabajadores?: boolean;
    tieneTrabajadoresDependientes?: boolean;
    entregaEpp?: boolean;
    usaSustanciasQuimicas?: boolean;
    agentesRiesgo?: string[];
    tieneExposiciones?: boolean;
    regimenSubcontratacion?: boolean;
    cargosRequierenLicencias?: boolean;
    tareasConProcedimiento?: boolean;
  };
  trabajador?: {
    vinculo?: "CONTRATO_TRABAJO" | "HONORARIOS" | "OTRO";
  };
  asignacion?: {
    requiereEpp?: boolean;
    operaEquiposOVehiculos?: boolean;
    tareasCriticas?: string[];
    requiereAptitudEspecial?: boolean;
    esAsignacionAFaena?: boolean;
  };
  /** Eventos que gatillan requisitos (p. ej. cambio de tarea). */
  eventos?: string[];
};

export type FactPath =
  | `empresa.${keyof NonNullable<Facts["empresa"]>}`
  | `trabajador.${keyof NonNullable<Facts["trabajador"]>}`
  | `asignacion.${keyof NonNullable<Facts["asignacion"]>}`;

export const factLabels: Record<FactPath, string> = {
  "empresa.dotacion": "la dotación de la empresa",
  "empresa.tieneTrabajadores": "si la empresa tiene trabajadores",
  "empresa.tieneTrabajadoresDependientes": "si la empresa tiene trabajadores con contrato de trabajo",
  "empresa.entregaEpp": "si la empresa entrega elementos de protección personal",
  "empresa.usaSustanciasQuimicas": "si la empresa usa sustancias o productos químicos",
  "empresa.agentesRiesgo": "los agentes de riesgo presentes (ruido, sílice, UV, etc.)",
  "empresa.tieneExposiciones": "si existen exposiciones con protocolos de vigilancia",
  "empresa.regimenSubcontratacion": "si hay régimen de subcontratación",
  "empresa.cargosRequierenLicencias": "si algún cargo requiere licencias o competencias especiales",
  "empresa.tareasConProcedimiento": "si hay tareas que requieren procedimiento de trabajo seguro",
  "trabajador.vinculo": "el tipo de vínculo del trabajador",
  "asignacion.requiereEpp": "si la tarea requiere elementos de protección personal",
  "asignacion.operaEquiposOVehiculos": "si el trabajador opera equipos o vehículos",
  "asignacion.tareasCriticas": "las tareas críticas (altura, izaje, espacio confinado u otras)",
  "asignacion.requiereAptitudEspecial": "si la tarea exige aptitud o requisitos especiales",
  "asignacion.esAsignacionAFaena": "si es una asignación a faena u obra",
};

export type Rule =
  | { tipo: "siempre" }
  | { tipo: "revision"; motivo: string }
  /** Hecho sí/no o lista: verdadero/no vacía → APLICA; falso/vacía → siFalso. */
  | { tipo: "hecho"; hecho: FactPath; siFalso: "NO_APLICA" | "REVISION" }
  /** Valor igual → APLICA; distinto → siDistinto. */
  | { tipo: "igual"; hecho: FactPath; valor: string; siDistinto: "NO_APLICA" | "REVISION" }
  /** Umbral legal por un número (p. ej. dotación). Sin parámetro confirmado → REVISION. */
  | { tipo: "umbral"; hecho: FactPath; parametro: string }
  /** Se exige solo cuando ocurre un evento (p. ej. cambio de tarea). */
  | { tipo: "evento"; evento: string; descripcion: string }
  /** Sigue el resultado de otro requisito. */
  | { tipo: "depende"; codigo: string };

export type Parameter = { key: string; label: string; value: number | null; confirmed: boolean };

export type Evaluation = { outcome: Outcome; explanation: string };

export type EvalEnv = {
  facts: Facts;
  parameters: Map<string, Parameter>;
  /** Evalúa otro requisito por código (para reglas «depende»). */
  evaluateCode?: (code: string) => Evaluation | undefined;
};

function readFact(facts: Facts, path: FactPath): unknown {
  const [group, key] = path.split(".") as [keyof Facts, string];
  const obj = facts[group] as Record<string, unknown> | undefined;
  return obj?.[key];
}

export function evaluateRule(rule: Rule, env: EvalEnv): Evaluation {
  switch (rule.tipo) {
    case "siempre":
      return { outcome: "APLICA", explanation: "Se exige siempre." };

    case "revision":
      return { outcome: "REVISION", explanation: rule.motivo };

    case "hecho": {
      const value = readFact(env.facts, rule.hecho);
      const label = factLabels[rule.hecho];
      if (value === undefined || value === null) {
        return { outcome: "REVISION", explanation: `Falta saber ${label}.` };
      }
      const truthy = Array.isArray(value) ? value.length > 0 : Boolean(value);
      if (truthy) {
        const detail = Array.isArray(value) ? ` (${value.join(", ")})` : "";
        return { outcome: "APLICA", explanation: `Aplica según ${label}${detail}.` };
      }
      return rule.siFalso === "NO_APLICA"
        ? { outcome: "NO_APLICA", explanation: `No aplica según ${label}.` }
        : { outcome: "REVISION", explanation: `Revisar: según ${label}, podría no aplicar.` };
    }

    case "igual": {
      const value = readFact(env.facts, rule.hecho);
      const label = factLabels[rule.hecho];
      if (value === undefined || value === null) {
        return { outcome: "REVISION", explanation: `Falta saber ${label}.` };
      }
      if (value === rule.valor) return { outcome: "APLICA", explanation: `Aplica según ${label}.` };
      return rule.siDistinto === "NO_APLICA"
        ? { outcome: "NO_APLICA", explanation: `No aplica según ${label}.` }
        : { outcome: "REVISION", explanation: `Revisar: ${label} no es el habitual para este requisito.` };
    }

    case "umbral": {
      const param = env.parameters.get(rule.parametro);
      if (!param || !param.confirmed || param.value === null) {
        return {
          outcome: "REVISION",
          explanation: `Depende de un umbral legal (${param?.label ?? rule.parametro}) que aún no se confirma con fuente oficial.`,
        };
      }
      const value = readFact(env.facts, rule.hecho);
      if (typeof value !== "number") {
        return { outcome: "REVISION", explanation: `Falta saber ${factLabels[rule.hecho]}.` };
      }
      return value >= param.value
        ? { outcome: "APLICA", explanation: `Aplica: ${value} alcanza el umbral de ${param.value} (${param.label}).` }
        : { outcome: "NO_APLICA", explanation: `No aplica: ${value} es menor que el umbral de ${param.value} (${param.label}).` };
    }

    case "evento": {
      const happened = env.facts.eventos?.includes(rule.evento) ?? false;
      return happened
        ? { outcome: "APLICA", explanation: `Aplica porque ocurrió: ${rule.descripcion}.` }
        : { outcome: "NO_APLICA", explanation: `Se exigirá solo cuando ocurra: ${rule.descripcion}.` };
    }

    case "depende": {
      const other = env.evaluateCode?.(rule.codigo);
      if (!other) return { outcome: "REVISION", explanation: `Depende de ${rule.codigo}, que no se pudo evaluar.` };
      return { outcome: other.outcome, explanation: `Sigue a ${rule.codigo}: ${other.explanation}` };
    }
  }
}
