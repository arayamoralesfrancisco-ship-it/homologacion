import "server-only";
import { MUTUALS, parseMutual } from "@/lib/mutual";
import { riohsArticles } from "./templates-riohs";

/**
 * Plantillas de documentos según la legislación chilena de seguridad y salud en el trabajo.
 * Cada plantilla se rellena con las respuestas del cliente. El texto es un borrador profesional:
 * lo revisa y firma el prevencionista del equipo antes de entregarse.
 * Las referencias se escriben sin número de artículo cuando no están confirmadas; el equipo
 * debe validar el texto vigente en bcn.cl (Biblioteca del Congreso Nacional).
 */

export const MISSING = "[COMPLETAR";
const blank = (what: string) => `${MISSING}: ${what}]`;

export type TemplateContext = {
  empresa: string;
  rut: string;
  tipo: "Mandante" | "Contratista" | "Subcontratista";
  actividad: string | null;
  dotacion: number | null;
  faena: string | null;
  ubicacion: string | null;
  contratante: string | null;
  tareas: string | null;
  epp: boolean | null;
  quimicos: boolean | null;
  exposiciones: boolean | null;
  licencias: boolean | null;
  peligrosas: boolean | null;
  /** Clave de MUTUALS, o null si no la sabe. */
  mutual?: string | null;
};

type Template = { normas: string[]; objetivo: string; alcance: string; responsables: string[]; desarrollo: string[]; registros: string[] };

const VERIFICAR = "Verificar el texto vigente de cada norma en bcn.cl antes de aprobar.";

/** Texto del cliente dentro de una frase: «Trabajo en altura» → «trabajo en altura» (respeta siglas como «EPP»). */
const inSentence = (s: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/** «la ACHS, organismo administrador…» si se sabe la mutual; si no, el nombre genérico. */
export function organismo(c: Pick<TemplateContext, "mutual">) {
  const m = parseMutual(c.mutual);
  return m ? `${MUTUALS[m]}, organismo administrador de la Ley 16.744` : "el organismo administrador de la Ley 16.744";
}

function base(c: TemplateContext) {
  return {
    actividad: c.actividad || blank("actividad o rubro de la empresa"),
    dotacion: c.dotacion ?? blank("número de trabajadores"),
    lugar: c.faena ? `${c.faena}${c.ubicacion ? ` (${c.ubicacion})` : ""}` : blank("faena o centro de trabajo"),
    tareas: c.tareas ? inSentence(c.tareas) : "las tareas propias de la actividad",
    rubro: c.actividad ? inSentence(c.actividad) : blank("actividad o rubro de la empresa"),
  };
}

/** Lista de chequeo de columnas para documentos que son registros firmados. */
const tabla = (cols: string[]) => [`Formato de registro (una fila por trabajador): ${cols.join(" | ")}.`];

const TEMPLATES: Record<string, (c: TemplateContext) => Template> = {
  "DL-02": (c) => {
    const b = base(c);
    const menosDe10 = c.dotacion !== null && c.dotacion < 10;
    return {
      normas: [
        "Código del Trabajo, Libro I, Título III «Del reglamento interno» (arts. 153 a 157).",
        "Ley 16.744, art. 67: obligación de mantener reglamento de higiene y seguridad.",
        "Ley 21.643 (Ley Karin): protocolo y procedimiento de investigación y sanción del acoso laboral, sexual y la violencia en el trabajo.",
        "DS 44 (2024), reglamento sobre gestión preventiva de los riesgos laborales.",
      ],
      objetivo: `Establecer las obligaciones, prohibiciones y normas de orden, higiene y seguridad que rigen a ${c.empresa} y a sus trabajadores, para proteger su vida y salud.`,
      alcance: `Rige para todos los trabajadores de ${c.empresa} (dotación declarada: ${b.dotacion}), en sus instalaciones y en las faenas donde preste servicios, incluida ${b.lugar}.`,
      responsables: [
        "Empleador: dictar, difundir y hacer cumplir el reglamento; entregar copia gratuita a cada trabajador.",
        "Jefaturas y supervisores: velar por su cumplimiento en terreno.",
        "Trabajadores: conocerlo y cumplirlo.",
      ],
      desarrollo: [
        ...(menosDe10
          ? ["Nota: con menos de 10 trabajadores permanentes no es obligatorio el reglamento de orden (Código del Trabajo, art. 153), pero sí el de higiene y seguridad (Ley 16.744, art. 67). Se recomienda mantener ambos."]
          : []),
        ...riohsArticles(
          { empresa: c.empresa, rubro: b.rubro, tareas: b.tareas, dotacion: c.dotacion, quimicos: c.quimicos, peligrosas: c.peligrosas, licencias: c.licencias, exposiciones: c.exposiciones, organismo: organismo(c) },
          blank,
        ),
      ],
      registros: ["Reglamento firmado por el representante legal.", "Comprobantes de entrega a cada trabajador (ver DL-03).", "Constancia de envío a la Seremi de Salud y a la Dirección del Trabajo."],
    };
  },

  "DL-03": (c) => ({
    normas: ["Código del Trabajo, art. 156: entrega gratuita de copia del reglamento a cada trabajador."],
    objetivo: `Dejar constancia de que cada trabajador de ${c.empresa} recibió una copia del Reglamento Interno de Orden, Higiene y Seguridad y fue informado de su contenido.`,
    alcance: "Todos los trabajadores, al ingresar y cada vez que el reglamento se modifique.",
    responsables: ["Empleador o encargado de personas: entregar la copia y guardar el comprobante."],
    desarrollo: [
      `Yo, el trabajador individualizado abajo, declaro haber recibido gratuitamente una copia del Reglamento Interno de Orden, Higiene y Seguridad de ${c.empresa}, RUT ${c.rut}, y me comprometo a leerlo y cumplirlo.`,
      ...tabla(["Nombre completo", "RUT", "Cargo", "Fecha de entrega", "Versión del reglamento", "Firma"]),
    ],
    registros: ["Comprobantes firmados, guardados mientras dure la relación laboral y después de ella."],
  }),

  "DL-04": (c) => {
    const b = base(c);
    return {
      normas: ["DS 44 (2024): la entidad empleadora debe contar con una política de seguridad y salud en el trabajo.", "Ley 16.744."],
      objetivo: `Declarar el compromiso de ${c.empresa} con la seguridad y la salud de sus trabajadores en ${b.rubro}.`,
      alcance: `Todos los trabajadores de ${c.empresa} y las personas que trabajen en sus faenas, incluida ${b.lugar}.`,
      responsables: ["Máxima autoridad de la empresa: firmarla, difundirla y revisarla.", "Jefaturas: aplicarla en su área.", "Trabajadores: conocerla y participar."],
      desarrollo: [
        `${c.empresa} se compromete a:`,
        "1. Proteger la vida y la salud de todos sus trabajadores, previniendo accidentes del trabajo y enfermedades profesionales.",
        "2. Cumplir la normativa legal vigente en seguridad y salud en el trabajo y los requisitos de sus clientes.",
        "3. Identificar los peligros y evaluar los riesgos de sus actividades, y controlarlos con prioridad en eliminarlos en su origen.",
        "4. Consultar y hacer participar a los trabajadores y, si existe, al Comité Paritario.",
        "5. Informar y capacitar a sus trabajadores sobre los riesgos de su trabajo.",
        "6. Asignar los recursos necesarios y mejorar continuamente la gestión preventiva.",
        "7. Promover un ambiente de trabajo libre de acoso y violencia (Ley 21.643).",
        "Esta política se publica en lugares visibles, se entrega a los trabajadores y se revisa al menos una vez al año.",
      ],
      registros: ["Política firmada y fechada por la máxima autoridad.", "Evidencia de difusión (registro de firmas o fotografía de su publicación)."],
    };
  },

  "DL-05": (c) => {
    const b = base(c);
    return {
      normas: ["DS 44 (2024): identificación de peligros y evaluación de riesgos, con enfoque de género.", "Ley 16.744."],
      objetivo: `Identificar los peligros y evaluar los riesgos de las tareas de ${c.empresa} para definir medidas de control.`,
      alcance: `Todas las tareas, rutinarias y no rutinarias, que se realizan en ${b.lugar}, incluidas ${b.tareas}.`,
      responsables: ["Experto o encargado de prevención: elaborarla y actualizarla.", "Supervisores y trabajadores: participar en su elaboración.", "Gerencia: aprobarla y asignar recursos a las medidas."],
      desarrollo: [
        "Metodología: para cada proceso y tarea se identifican los peligros, se evalúa el riesgo como probabilidad × consecuencia y se clasifica en tolerable, moderado o intolerable.",
        "Jerarquía de controles: eliminación, sustitución, controles de ingeniería, controles administrativos y, por último, elementos de protección personal.",
        `Peligros que deben evaluarse según lo informado por el cliente: ${[
          c.peligrosas ? "tareas peligrosas declaradas (por ejemplo, altura, electricidad o excavación)" : null,
          c.quimicos ? "exposición a sustancias químicas" : null,
          c.exposiciones ? "agentes de salud (ruido, polvo, radiación UV u otros)" : null,
          c.licencias ? "conducción de vehículos u operación de maquinaria" : null,
          "caídas al mismo nivel, manejo manual de cargas y riesgos psicosociales",
        ]
          .filter(Boolean)
          .join("; ")}.`,
        ...tabla(["Proceso", "Tarea", "Peligro", "Riesgo", "Probabilidad", "Consecuencia", "Nivel de riesgo", "Medida de control", "Responsable", "Plazo"]),
        "Se actualiza al cambiar los procesos, después de un accidente y al menos una vez al año.",
      ],
      registros: ["Matriz firmada por quien la elabora y quien la aprueba.", "Registro de participación de los trabajadores."],
    };
  },

  "DL-06": (c) => ({
    normas: ["DS 44 (2024): programa de trabajo preventivo anual.", "Ley 16.744."],
    objetivo: `Planificar las actividades preventivas de ${c.empresa} para controlar los riesgos identificados en la matriz (DL-05).`,
    alcance: `Doce meses de actividades en ${base(c).lugar} y en las demás faenas de la empresa.`,
    responsables: ["Gerencia: aprobarlo y entregar los recursos.", "Encargado de prevención: ejecutarlo y medir su avance."],
    desarrollo: [
      "Actividades mínimas del programa:",
      "1. Actualización de la matriz de riesgos.",
      "2. Información de riesgos laborales a cada trabajador al ingresar.",
      "3. Capacitaciones según la matriz.",
      "4. Inspecciones planeadas de instalaciones, equipos y herramientas.",
      "5. Observaciones de conducta en terreno.",
      "6. Control de entrega y uso de elementos de protección personal.",
      "7. Simulacro de emergencia.",
      "8. Investigación de accidentes e incidentes.",
      "9. Revisión anual de resultados.",
      ...tabla(["Actividad", "Responsable", "Mes programado", "Mes realizado", "Evidencia", "% de avance"]),
    ],
    registros: ["Programa firmado.", "Seguimiento mensual con porcentaje de cumplimiento."],
  }),

  "DL-07": (c) => {
    const b = base(c);
    return {
      normas: ["DS 44 (2024): gestión de riesgos de emergencias, catástrofes o desastres.", "Ley 21.364, Sistema Nacional de Prevención y Respuesta ante Desastres.", "DS 594, condiciones sanitarias y ambientales básicas en los lugares de trabajo."],
      objetivo: `Definir cómo ${c.empresa} previene y responde ante emergencias para proteger a las personas.`,
      alcance: `Todas las personas presentes en ${b.lugar}. En faenas de un mandante, se coordina con su plan de emergencia.`,
      responsables: ["Gerencia: aprobar el plan.", "Líder de emergencia: dirigir la respuesta.", "Trabajadores: conocer las vías de evacuación y los puntos de encuentro."],
      desarrollo: [
        "Emergencias consideradas: incendio, sismo y tsunami (según ubicación), accidente grave, derrame de sustancias, corte de energía y aluvión o eventos climáticos.",
        "Para cada emergencia: alarma, evacuación, punto de encuentro, conteo de personas, primeros auxilios y aviso a los servicios de emergencia.",
        `Teléfonos de emergencia: Ambulancia 131, Bomberos 132, Carabineros 133 y ${organismo(c)}.`,
        "Recursos: extintores vigentes, botiquín, señalización y vías de evacuación despejadas.",
        "Simulacros: al menos uno al año, con registro y lecciones aprendidas.",
      ],
      registros: ["Plan firmado.", "Registros de simulacros.", "Control de extintores y equipos de emergencia."],
    };
  },

  "DL-08": (c) => ({
    normas: ["DS 44 (2024): mapa de riesgos del lugar de trabajo."],
    objetivo: `Representar gráficamente los riesgos de ${base(c).lugar} para que todos los trabajadores los conozcan.`,
    alcance: "Cada centro de trabajo o faena donde se desempeñen los trabajadores.",
    responsables: ["Encargado de prevención: elaborarlo con participación de los trabajadores.", "Supervisores: mantenerlo publicado y actualizado."],
    desarrollo: [
      "Contenido: plano o croquis del lugar con zonas de trabajo, vías de circulación, salidas de emergencia, extintores, punto de encuentro y la ubicación de cada riesgo con su símbolo.",
      "Los riesgos se obtienen de la matriz (DL-05) y se usan colores por nivel de riesgo.",
      "Se publica en un lugar visible y se actualiza al cambiar el lugar o los procesos.",
    ],
    registros: ["Mapa fechado y firmado.", "Registro de difusión a los trabajadores."],
  }),

  "DL-09": (c) => {
    const b = base(c);
    return {
      normas: ["DS 44 (2024): medidas de control y procedimientos de trabajo.", "Ley 16.744, art. 68: obligación de implementar medidas de higiene y seguridad.", "Normas chilenas (NCh) aplicables a cada tarea."],
      objetivo: `Establecer cómo realizar de manera segura las tareas críticas de ${c.empresa}: ${b.tareas}.`,
      alcance: `Trabajadores que ejecutan estas tareas en ${b.lugar}.`,
      responsables: ["Supervisor: verificar que se cumpla antes y durante la tarea.", "Trabajador: aplicarlo y detener el trabajo si no es seguro.", "Encargado de prevención: revisarlo y capacitar."],
      desarrollo: [
        "Se elabora un procedimiento por cada tarea crítica identificada en la matriz (DL-05). Cada procedimiento contiene:",
        "1. Objetivo y alcance de la tarea.",
        "2. Personal requerido y sus competencias o certificaciones.",
        "3. Equipos, herramientas y elementos de protección personal.",
        "4. Paso a paso de la tarea, con el riesgo y la medida de control de cada paso.",
        "5. Prohibiciones y condiciones para detener el trabajo.",
        "6. Qué hacer en caso de emergencia.",
        ...(c.peligrosas
          ? ["Para tareas de alto riesgo (altura, energía eléctrica, excavaciones, espacios confinados, izaje) se exige permiso de trabajo y análisis de riesgo de la tarea (AST) antes de comenzar."]
          : []),
      ],
      registros: ["Procedimientos firmados.", "Registro de capacitación de cada procedimiento.", "Permisos de trabajo y AST completados."],
    };
  },

  "DL-10": (c) => ({
    normas: ["Ley 16.744, art. 68: el empleador debe proporcionar gratuitamente los elementos de protección personal.", "DS 594: elementos de protección personal.", "DS 44 (2024).", "Elementos certificados según el DS 18 del Ministerio de Salud."],
    objetivo: `Definir cómo ${c.empresa} selecciona, entrega, mantiene y repone los elementos de protección personal (EPP).`,
    alcance: "Todos los trabajadores expuestos a riesgos que requieren EPP según la matriz (DL-05).",
    responsables: ["Empleador: entregarlos sin costo y reponerlos.", "Supervisor: controlar su uso.", "Trabajador: usarlos, cuidarlos y avisar si están dañados."],
    desarrollo: [
      ...(c.epp === false ? ["Atención: el cliente declaró que hoy no entrega EPP. La ley lo obliga a entregarlos gratuitamente cuando los riesgos no se pueden eliminar."] : []),
      "1. Selección: según el riesgo de cada cargo; solo elementos con certificación de calidad.",
      "2. Entrega: al ingresar y cada vez que se requiera, con registro firmado (DL-11).",
      "3. Uso: capacitación sobre cómo usarlos y sus limitaciones.",
      "4. Mantención: limpieza y guardado según el fabricante.",
      "5. Reposición: inmediata ante daño, desgaste o vencimiento, sin costo para el trabajador.",
      ...tabla(["Cargo", "Riesgo", "EPP requerido", "Norma o certificación", "Frecuencia de reposición"]),
    ],
    registros: ["Matriz de EPP por cargo.", "Registros de entrega (DL-11).", "Certificados de los elementos."],
  }),

  "DL-11": (c) => ({
    normas: ["Ley 16.744, art. 68.", "DS 594.", "DS 44 (2024)."],
    objetivo: `Dejar constancia de la entrega gratuita de elementos de protección personal a los trabajadores de ${c.empresa}.`,
    alcance: "Cada entrega o reposición de EPP.",
    responsables: ["Encargado de bodega o supervisor: entregar y registrar.", "Trabajador: firmar la recepción."],
    desarrollo: [
      "Declaro haber recibido gratuitamente los elementos indicados, haber sido instruido en su uso correcto y me comprometo a usarlos y cuidarlos.",
      ...tabla(["Nombre", "RUT", "Cargo", "Elemento", "Marca/modelo", "Certificación", "Cantidad", "Fecha", "Motivo (ingreso/reposición)", "Firma"]),
    ],
    registros: ["Fichas firmadas por trabajador.", "Copia de los certificados de calidad de cada elemento."],
  }),

  "DL-12": (c) => ({
    normas: ["DS 44 (2024): obligación de informar los riesgos laborales a los trabajadores (antes «Obligación de Informar», DS 40)."],
    objetivo: `Informar a cada trabajador de ${c.empresa}, de forma oportuna y adecuada, los riesgos de su trabajo, las medidas preventivas y los métodos de trabajo correctos.`,
    alcance: "Todo trabajador al ingresar, al cambiar de tarea o cuando cambien los riesgos.",
    responsables: ["Empleador: entregar la información antes de comenzar el trabajo.", "Supervisor o encargado de prevención: realizar la charla.", "Trabajador: firmar la recepción."],
    desarrollo: [
      `Contenido mínimo para ${base(c).lugar}: riesgos de cada tarea según la matriz (DL-05), consecuencias para la salud, medidas preventivas, EPP obligatorios, procedimientos de trabajo seguro y qué hacer en caso de accidente o emergencia.`,
      ...(c.quimicos ? ["Incluir los productos químicos que se usan, su hoja de datos de seguridad y los límites de exposición."] : []),
      ...tabla(["Nombre", "RUT", "Cargo", "Riesgos informados", "Fecha", "Relator", "Firma del trabajador"]),
    ],
    registros: ["Registro firmado por cada trabajador, guardado mientras dure la relación laboral."],
  }),

  "DL-13": (c) => ({
    normas: ["DS 44 (2024).", "Ley 16.744."],
    objetivo: `Asegurar que cada trabajador conozca la empresa, la faena y su puesto de trabajo antes de comenzar a trabajar.`,
    alcance: `Trabajadores nuevos y trabajadores que ingresan a ${base(c).lugar}.`,
    responsables: ["Encargado de prevención: inducción de empresa.", "Supervisor de faena: inducción de obra y de puesto."],
    desarrollo: [
      "1. Inducción de empresa: política de seguridad, reglamento interno, derechos y obligaciones.",
      `2. Inducción de obra o faena: reglas del lugar${c.contratante ? ` y exigencias de ${c.contratante}` : ""}, plan de emergencia y punto de encuentro.`,
      "3. Inducción de puesto: tareas, riesgos, procedimientos y EPP del cargo.",
      ...tabla(["Nombre", "RUT", "Cargo", "Tipo de inducción", "Temas", "Duración", "Fecha", "Relator", "Firma"]),
    ],
    registros: ["Registros firmados de las tres inducciones."],
  }),

  "DL-14": (c) => ({
    normas: ["DS 44 (2024): capacitación en seguridad y salud en el trabajo, incluida la capacitación básica de al menos 8 horas."],
    objetivo: `Planificar y registrar la capacitación preventiva de los trabajadores de ${c.empresa}.`,
    alcance: "Todos los trabajadores, según los riesgos de su cargo.",
    responsables: ["Empleador: financiar y otorgar tiempo para capacitarse.", "Encargado de prevención: planificar y registrar."],
    desarrollo: [
      "1. Capacitación básica en seguridad y salud en el trabajo (mínimo 8 horas), según lo exigido por el DS 44.",
      "2. Capacitaciones específicas según la matriz de riesgos (DL-05)",
      ...(c.peligrosas ? ["   - Trabajo en altura, energías peligrosas u otras tareas críticas declaradas."] : []),
      ...(c.quimicos ? ["   - Manejo seguro de sustancias químicas y hojas de datos de seguridad."] : []),
      ...(c.licencias ? ["   - Conducción segura u operación de maquinaria."] : []),
      "3. Primeros auxilios y uso de extintores.",
      ...tabla(["Nombre", "RUT", "Curso", "Horas", "Fecha", "Relator/OTEC", "Evaluación", "Firma"]),
    ],
    registros: ["Programa anual de capacitación.", "Listas de asistencia firmadas y certificados."],
  }),

  "DL-15": (c) => ({
    normas: ["Ley 16.744, art. 76: denuncia de accidentes del trabajo (DIAT) y enfermedades profesionales (DIEP).", "Compendio de normas de la Superintendencia de Seguridad Social (SUSESO) sobre accidentes graves y fatales.", "DS 44 (2024): investigación de accidentes."],
    objetivo: `Registrar, denunciar e investigar los accidentes e incidentes de ${c.empresa} para que no se repitan.`,
    alcance: "Todo accidente del trabajo, de trayecto, enfermedad profesional e incidente (casi accidente).",
    responsables: ["Empleador: denunciar al organismo administrador.", "Supervisor: informar de inmediato.", "Encargado de prevención o Comité Paritario: investigar."],
    desarrollo: [
      "1. Atención inmediata del lesionado y traslado al organismo administrador.",
      "2. Denuncia individual de accidente del trabajo (DIAT) al organismo administrador.",
      "3. Accidente grave o fatal: suspender de inmediato la faena afectada, evacuar si es necesario e informar a la Inspección del Trabajo y a la Seremi de Salud según las instrucciones de la SUSESO.",
      "4. Investigación: hechos, causas (método del árbol de causas u otro) y medidas correctivas con responsable y plazo.",
      "5. Seguimiento de las medidas y difusión de lo aprendido.",
      ...tabla(["Fecha", "Trabajador", "Tipo (trabajo/trayecto/incidente)", "Descripción", "Lesión", "Días perdidos", "Causas", "Medidas", "Responsable", "Estado"]),
    ],
    registros: ["Copias de las DIAT/DIEP.", "Informes de investigación.", "Seguimiento de las medidas correctivas."],
  }),

  "DL-17": (c) => ({
    normas: [
      "Ley 16.744: el empleador debe vigilar las condiciones de trabajo y la salud de los trabajadores expuestos.",
      "DS 594: condiciones sanitarias y ambientales básicas y límites permisibles de exposición.",
      "DS 109: calificación y evaluación de accidentes del trabajo y enfermedades profesionales.",
      "DS 44 (2024): gestión preventiva de los riesgos laborales.",
      "Protocolos de vigilancia del Ministerio de Salud aplicables (ver DL-27).",
    ],
    objetivo: `Planificar y registrar la vigilancia del ambiente de trabajo y de la salud de los trabajadores de ${c.empresa} expuestos a agentes de riesgo.`,
    alcance: `Puestos de trabajo con exposición a agentes físicos, químicos, biológicos, ergonómicos o psicosociales en ${base(c).lugar}.`,
    responsables: [
      "Empleador: solicitar las evaluaciones a su organismo administrador, enviar a los trabajadores a sus exámenes y aplicar las medidas indicadas.",
      "Prevencionista: identificar los agentes, coordinar las evaluaciones y hacer seguimiento.",
      "Organismo administrador (mutualidad o ISL): evaluar el ambiente y realizar la vigilancia de salud.",
    ],
    desarrollo: [
      ...(c.exposiciones === false ? ["Nota: el cliente declaró que no hay exposiciones a agentes de salud. Confirmar en terreno antes de firmar."] : []),
      "1. Identificación de agentes por puesto de trabajo, a partir de la matriz de riesgos (DL-05).",
      "2. Vigilancia ambiental: evaluación cualitativa y, cuando corresponda, mediciones del organismo administrador comparadas con los límites del DS 594.",
      "3. Vigilancia de salud: ingreso de los trabajadores expuestos al programa del organismo administrador (exámenes preocupacionales, ocupacionales periódicos y de egreso según el protocolo).",
      "4. Medidas de control según los resultados, priorizando eliminar o reducir el agente en su origen.",
      "5. Reevaluación con la periodicidad que indique el protocolo o el organismo administrador.",
      ...tabla(["Puesto", "Agente", "Protocolo", "Fecha evaluación ambiental", "Resultado", "Trabajadores expuestos", "Exámenes (fecha)", "Medidas", "Próxima evaluación"]),
    ],
    registros: ["Informes técnicos del organismo administrador.", "Nómina de trabajadores expuestos.", "Certificados de exámenes y su seguimiento (con resguardo de la confidencialidad médica)."],
  }),

  "DL-18": (c) => {
    const obligatorio = c.dotacion !== null && c.dotacion > 25;
    return {
      normas: [
        "Ley 16.744, art. 66: Comité Paritario de Higiene y Seguridad en empresas, faenas o sucursales con más de 25 trabajadores.",
        "DS 44 (2024): constitución, funcionamiento y funciones de los Comités Paritarios.",
        "DS 76 (2006): Comité Paritario de Faena en obras con contratistas y subcontratistas.",
      ],
      objetivo: `Constituir y hacer funcionar el Comité Paritario de Higiene y Seguridad de ${c.empresa}, y dejar respaldo de su trabajo.`,
      alcance: `${c.empresa}, en ${base(c).lugar}.`,
      responsables: [
        "Empleador: designar a sus representantes, convocar la elección de los trabajadores y dar las facilidades para que el comité funcione.",
        "Trabajadores: elegir a sus representantes por votación secreta.",
        "Comité Paritario: cumplir sus funciones y llevar actas de cada reunión.",
        "Prevencionista: asesorar al comité y participar en sus reuniones.",
      ],
      desarrollo: [
        obligatorio
          ? `La empresa declara ${c.dotacion} trabajadores: le corresponde constituir Comité Paritario.`
          : "Con 25 trabajadores o menos no es obligatorio el Comité Paritario; corresponde Delegado de Seguridad y Salud en el Trabajo (ver DL-19). Confirmar la dotación antes de firmar.",
        "A. CONSTITUCIÓN",
        "1. Integración: 3 representantes del empleador y 3 representantes de los trabajadores, titulares, con sus respectivos suplentes.",
        "2. Elección de los representantes de los trabajadores por votación secreta y directa, convocada con anticipación; se levanta acta de la elección.",
        "3. Constitución dentro del plazo legal desde que la empresa cumple la dotación; acta de constitución con elección de presidente y secretario.",
        "4. Duración del mandato y fuero del representante titular de los trabajadores según la ley.",
        "B. FUNCIONES",
        "1. Asesorar e instruir a los trabajadores en el uso correcto de los elementos de protección personal.",
        "2. Vigilar el cumplimiento de las medidas de prevención, higiene y seguridad por la empresa y los trabajadores.",
        "3. Investigar las causas de los accidentes del trabajo y enfermedades profesionales.",
        "4. Decidir si un accidente o enfermedad se debió a negligencia inexcusable del trabajador.",
        "5. Indicar la adopción de las medidas de higiene y seguridad que sirvan para la prevención de los riesgos.",
        "6. Promover la realización de cursos de capacitación profesional para los trabajadores.",
        "C. FUNCIONAMIENTO",
        "1. Reunión ordinaria una vez al mes, y extraordinaria cuando lo pidan conjuntamente un representante de cada parte o cuando ocurra un accidente grave o fatal.",
        "2. Programa de trabajo anual con actividades, responsables y plazos.",
        "Formato de acta de reunión: N° de acta | Fecha y hora | Asistentes (titulares/suplentes) | Temas tratados | Acuerdos | Responsable | Plazo | Firma de los asistentes.",
      ],
      registros: ["Acta de elección de los representantes de los trabajadores.", "Acta de constitución del comité.", "Actas de todas las reuniones.", "Programa de trabajo anual y su seguimiento.", "Informes de investigación de accidentes realizados por el comité."],
    };
  },

  "DL-19": (c) => ({
    normas: [
      "DS 44 (2024): Delegado de Seguridad y Salud en el Trabajo en entidades empleadoras que no están obligadas a constituir Comité Paritario.",
      "Ley 16.744, art. 66.",
    ],
    objetivo: `Elegir y dejar constancia del Delegado de Seguridad y Salud en el Trabajo de ${c.empresa}, y de sus funciones.`,
    alcance: `Trabajadores de ${c.empresa} en ${base(c).lugar}.`,
    responsables: [
      "Empleador: convocar la elección, dar facilidades al delegado y considerar sus observaciones.",
      "Trabajadores: elegir al delegado.",
      "Delegado: cumplir sus funciones y dejar registro de sus actividades.",
    ],
    desarrollo: [
      c.dotacion !== null && c.dotacion > 25
        ? `Nota: la empresa declara ${c.dotacion} trabajadores; con más de 25 corresponde Comité Paritario (DL-18). Confirmar si este documento aplica.`
        : `La empresa declara ${base(c).dotacion} trabajadores. Verificar en el DS 44 si con esa dotación corresponde elegir delegado.`,
      "1. Elección: los trabajadores eligen al delegado por votación; se levanta acta con los votos y el resultado.",
      "2. Funciones: canalizar las inquietudes de los trabajadores en seguridad y salud, vigilar el cumplimiento de las medidas preventivas, participar en la identificación de peligros y en la investigación de accidentes, y promover la capacitación.",
      "3. Capacitación del delegado en seguridad y salud en el trabajo, con apoyo del organismo administrador.",
      "4. Reunión periódica del delegado con el empleador para revisar las condiciones de trabajo.",
      "Formato de acta de elección: Fecha | Trabajadores con derecho a voto | Votantes | Candidatos y votos | Delegado electo (nombre, RUT, cargo) | Firmas del empleador, del delegado y de dos trabajadores como testigos.",
    ],
    registros: ["Acta de elección del delegado.", "Registro de sus actividades y reuniones con el empleador.", "Certificado de capacitación del delegado."],
  }),

  "DL-20": (c) => {
    const obligatorio = c.dotacion !== null && c.dotacion > 100;
    return {
      normas: [
        "Ley 16.744, art. 66: Departamento de Prevención de Riesgos en empresas con más de 100 trabajadores, dirigido por un experto en prevención de riesgos.",
        "DS 44 (2024): organización y funciones del Departamento de Prevención y categorías del experto.",
        "DS 76 (2006): Departamento de Prevención de Faena cuando la obra supera los 100 trabajadores en total.",
      ],
      objetivo: `Organizar el Departamento de Prevención de Riesgos de ${c.empresa} y definir sus funciones, recursos y responsable.`,
      alcance: `Todas las áreas y faenas de ${c.empresa}, incluida ${base(c).lugar}.`,
      responsables: [
        "Gerencia: crear el departamento, asignarle recursos y darle acceso a la información.",
        "Experto en prevención de riesgos a cargo: el profesional que firma este documento, con su número de registro SEREMI.",
        "Jefaturas: aplicar las medidas que el departamento indique.",
      ],
      desarrollo: [
        obligatorio
          ? `La empresa declara ${c.dotacion} trabajadores: le corresponde Departamento de Prevención de Riesgos.`
          : "Con 100 trabajadores o menos el Departamento de Prevención no es obligatorio; puede mantenerse como buena práctica. Confirmar la dotación antes de firmar.",
        "1. Dependencia: el departamento depende directamente de la gerencia y su jefe es un experto en prevención de riesgos de la categoría que exige el DS 44 según el tamaño y el riesgo de la empresa.",
        "2. Funciones: reconocer y evaluar los riesgos; controlarlos; acción educativa de prevención; registrar y analizar los accidentes y enfermedades; asesorar técnicamente al Comité Paritario, a las jefaturas y a los trabajadores.",
        "3. Programa anual de prevención (ver DL-06) con metas, actividades, responsables y plazos.",
        "4. Indicadores mensuales: tasa de accidentabilidad, tasa de siniestralidad, días perdidos y cumplimiento del programa.",
        "5. Informe periódico a la gerencia y al Comité Paritario.",
      ],
      registros: ["Documento de creación del departamento firmado por la gerencia.", "Antecedentes del experto: título, registro SEREMI y contrato.", "Programa anual, informes e indicadores."],
    };
  },

  "DL-26": (c) => ({
    normas: [
      "Ley 16.744 y DS 44 (2024): el empleador debe asegurar que cada trabajador esté capacitado y autorizado para las tareas que realiza.",
      "Ley 18.290 (Ley de Tránsito): licencia de conducir de la clase que corresponda al vehículo o máquina.",
      "Normativa SEC para instaladores eléctricos y de gas autorizados, cuando aplique.",
      "Normas chilenas y del fabricante para trabajo en altura, izaje y espacios confinados.",
    ],
    objetivo: `Identificar qué cargos de ${c.empresa} requieren licencias, autorizaciones o competencias especiales, y mantener el respaldo vigente de cada trabajador.`,
    alcance: `Cargos que conducen vehículos, operan equipos o maquinaria, o hacen trabajos críticos${c.tareas ? ` (${inSentence(c.tareas)})` : ""}.`,
    responsables: [
      "Empleador: verificar la licencia o competencia antes de asignar la tarea y controlar su vencimiento.",
      "Prevencionista: definir los requisitos por cargo y autorizar internamente las tareas críticas.",
      "Trabajador: mantener vigentes sus licencias y avisar cualquier cambio.",
    ],
    desarrollo: [
      ...(c.licencias === false ? ["Nota: el cliente declaró que ningún cargo requiere licencias. Confirmar antes de firmar."] : []),
      "1. Matriz de requisitos por cargo: licencia de conducir (clase), operador de grúa horquilla u otra maquinaria, rigger o señalero, trabajo en altura, espacios confinados, soldadura, electricista o instalador autorizado, manejo de sustancias peligrosas.",
      "2. Verificación antes del ingreso a la faena: copia del documento, revisión de vigencia y, si corresponde, consulta en la fuente oficial.",
      "3. Autorización interna escrita para tareas críticas, firmada por el prevencionista, después de verificar la capacitación y la aptitud.",
      "4. Control de vencimientos con aviso anticipado y retiro de la tarea si el documento vence.",
      ...tabla(["Nombre", "RUT", "Cargo", "Licencia o competencia", "N° o institución", "Fecha de emisión", "Vencimiento", "Autorización interna (fecha)", "Firma"]),
    ],
    registros: ["Copias de licencias y certificados vigentes.", "Autorizaciones internas firmadas.", "Control de vencimientos."],
  }),

  "DL-27": (c) => ({
    normas: [
      "Protocolos de vigilancia del Ministerio de Salud, según los riesgos presentes:",
      "PREXOR (ruido), PLANESI (sílice), TMERT (trastornos musculoesqueléticos de extremidades superiores), manejo manual de carga (Ley 20.949), radiación UV de origen solar (Ley 20.096), hipobaria intermitente crónica (gran altitud), plaguicidas y riesgos psicosociales (instrumento CEAL-SM/SUSESO).",
      "DS 594: límites permisibles de exposición.",
    ],
    objetivo: `Identificar qué protocolos de vigilancia de salud aplican a ${c.empresa} y programar su implementación.`,
    alcance: `Trabajadores expuestos a agentes de riesgo para la salud en ${base(c).lugar}.`,
    responsables: ["Empleador: implementar los protocolos con su organismo administrador.", "Encargado de prevención: coordinar evaluaciones y seguimiento."],
    desarrollo: [
      c.exposiciones
        ? "El cliente declaró exposición a ruido, polvo, sol intenso u otros riesgos de salud: corresponde evaluar al menos PREXOR, PLANESI y radiación UV según el caso."
        : "El cliente no declaró exposiciones a agentes de salud; aun así aplican siempre el protocolo de riesgos psicosociales y, si hay levantamiento de cargas, el de manejo manual de carga.",
      "Programa: 1) evaluación cualitativa del riesgo, 2) evaluación cuantitativa con el organismo administrador cuando corresponda, 3) medidas de control, 4) ingreso de trabajadores expuestos a vigilancia de salud, 5) reevaluación periódica.",
      ...tabla(["Protocolo", "¿Aplica?", "Puestos expuestos", "Evaluación (fecha)", "Medidas", "Vigilancia de salud", "Próxima revisión"]),
    ],
    registros: ["Informes del organismo administrador.", "Nómina de expuestos y exámenes de vigilancia."],
  }),

  "DL-28": (c) => ({
    normas: [
      "Ley 16.744, art. 66 bis: deberes de la empresa principal sobre sus contratistas y subcontratistas.",
      "DS 76 (2006), reglamento para la aplicación del art. 66 bis.",
      "Código del Trabajo, art. 183-E (Ley 20.123): la empresa principal debe proteger la vida y salud de todos los trabajadores de su obra.",
    ],
    objetivo: `Coordinar las actividades preventivas entre ${c.empresa}${c.contratante ? ` y ${c.contratante}` : ""} y las demás empresas que trabajan en la misma obra o faena.`,
    alcance: `Obra o faena ${base(c).lugar}.`,
    responsables: [
      c.tipo === "Mandante" ? `${c.empresa}, como empresa principal: vigilar el cumplimiento de sus contratistas y subcontratistas.` : `${c.empresa}, como ${c.tipo.toLowerCase()}: cumplir el reglamento especial de la empresa principal y entregar la información que se le pida.`,
      "Encargados de prevención de cada empresa: participar en la coordinación.",
    ],
    desarrollo: [
      ...(c.tipo === "Mandante"
        ? [
            "A. REGLAMENTO ESPECIAL PARA EMPRESAS CONTRATISTAS Y SUBCONTRATISTAS (DS 76)",
            `1. ${c.empresa}, como empresa principal, dicta este reglamento especial, obligatorio para todas las empresas contratistas y subcontratistas que trabajen en la obra o faena.`,
            "2. Requisitos de ingreso: afiliación al organismo administrador, matriz de riesgos y procedimientos de sus tareas, nómina de trabajadores con su información de riesgos (IRL/DAS), EPP certificados y licencias o competencias exigidas.",
            "3. Obligaciones de las contratistas: cumplir la normativa de seguridad y salud, este reglamento y las instrucciones de la empresa principal; informar de inmediato los accidentes; participar en la coordinación.",
            "4. Fiscalización: inspecciones de la empresa principal, con registro de observaciones y plazos de corrección; facultad de detener trabajos ante riesgo grave e inminente.",
            "5. Sanciones por incumplimiento, según el contrato con cada empresa.",
            "B. SISTEMA DE GESTIÓN DE LA SEGURIDAD Y SALUD EN EL TRABAJO DE LA FAENA (DS 76)",
            "Obligatorio cuando la obra o faena supera los 50 trabajadores en total, sumando los de todas las empresas. Elementos: política, organización, planificación (programa de trabajo de la faena), evaluación del desempeño y acción para la mejora continua.",
            "C. COORDINACIÓN",
          ]
        : []),
      "1. Antes de iniciar: entrega de documentación (matriz de riesgos, procedimientos, nómina de trabajadores, afiliación al organismo administrador).",
      "2. Reunión de coordinación de inicio y reuniones periódicas.",
      "3. Cumplimiento del Reglamento Especial para empresas contratistas y subcontratistas de la empresa principal (DS 76).",
      "4. Comité Paritario de Faena y Departamento de Prevención de Faena cuando la dotación total supere los umbrales del DS 76.",
      "5. Información de accidentes a la empresa principal.",
    ],
    registros: ["Actas de reuniones de coordinación.", "Documentación entregada a la empresa principal.", "Registro de inspecciones conjuntas."],
  }),

  "DL-29": (c) => ({
    normas: [
      "DS 594: condiciones sanitarias y ambientales y límites permisibles.",
      "DS 57 (2019) del Ministerio de Salud: clasificación, etiquetado y notificación de sustancias químicas (Sistema Globalmente Armonizado).",
      "NCh 2245: hoja de datos de seguridad.",
      "DS 43 (2015) del Ministerio de Salud: almacenamiento de sustancias peligrosas.",
    ],
    objetivo: `Asegurar que los trabajadores de ${c.empresa} conozcan los peligros de las sustancias químicas que usan y cómo protegerse.`,
    alcance: "Trabajadores que usan, almacenan o transportan sustancias peligrosas.",
    responsables: ["Empleador: mantener la hoja de datos de seguridad (HDS) de cada producto y entregar la información.", "Trabajador: firmar la recepción y seguir las indicaciones."],
    desarrollo: [
      ...(c.quimicos === false ? ["Nota: el cliente declaró que no usa productos químicos. Confirmar con el cliente antes de aprobar."] : []),
      "1. Inventario de sustancias con su HDS en español disponible en el lugar de trabajo.",
      "2. Etiquetado de envases según el Sistema Globalmente Armonizado.",
      "3. Información a cada trabajador: peligros, EPP, primeros auxilios, qué hacer ante un derrame.",
      ...tabla(["Nombre", "RUT", "Sustancia", "HDS entregada (sí/no)", "Fecha", "Relator", "Firma"]),
    ],
    registros: ["Inventario de sustancias.", "HDS vigentes.", "Registros firmados de información a los trabajadores."],
  }),
};

export const hasTemplate = (code: string) => code in TEMPLATES;

/** Texto completo del borrador según la plantilla, o null si el código no tiene plantilla. */
export function renderTemplate(code: string, title: string, c: TemplateContext): string | null {
  const t = TEMPLATES[code]?.(c);
  if (!t) return null;
  const b = base(c);
  return [
    title.toUpperCase(),
    "",
    `Empresa: ${c.empresa} · RUT ${c.rut} · ${c.tipo}`,
    `Actividad: ${b.actividad}`,
    `Dotación: ${b.dotacion}`,
    `Faena o centro de trabajo: ${b.lugar}`,
    ...(c.contratante ? [`${c.tipo === "Subcontratista" ? "Contratista principal" : "Mandante"}: ${c.contratante}`] : []),
    "",
    "1. OBJETIVO",
    t.objetivo,
    "",
    "2. MARCO NORMATIVO",
    ...t.normas.map((n) => `- ${n}`),
    VERIFICAR,
    "",
    "3. ALCANCE",
    t.alcance,
    "",
    "4. RESPONSABLES",
    ...t.responsables.map((r) => `- ${r}`),
    "",
    "5. DESARROLLO",
    ...t.desarrollo,
    "",
    "6. REGISTROS Y RESPALDO",
    ...t.registros.map((r) => `- ${r}`),
    "",
    "FIRMAS",
    `Representante legal: ${blank("nombre y RUT del representante legal")}`,
    "Firma: ______________________   Fecha: ____/____/______",
  ].join("\n");
}
