import "server-only";

/**
 * Plantillas de documentos según la legislación chilena de seguridad y salud en el trabajo.
 * Cada plantilla se rellena con las respuestas del cliente. El texto es un borrador profesional:
 * lo revisa y aprueba un prevencionista o abogado del equipo antes de entregarse.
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
};

type Template = { normas: string[]; objetivo: string; alcance: string; responsables: string[]; desarrollo: string[]; registros: string[] };

const VERIFICAR = "Verificar el texto vigente de cada norma en bcn.cl antes de aprobar.";

function base(c: TemplateContext) {
  return {
    actividad: c.actividad || blank("actividad o rubro de la empresa"),
    dotacion: c.dotacion ?? blank("número de trabajadores"),
    lugar: c.faena ? `${c.faena}${c.ubicacion ? ` (${c.ubicacion})` : ""}` : blank("faena o centro de trabajo"),
    tareas: c.tareas || "las tareas propias de la actividad",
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
        "PRIMERA PARTE: NORMAS DE ORDEN",
        "Título I. Ingreso: requisitos y documentos que debe presentar el postulante.",
        "Título II. Contrato de trabajo: plazo para escriturarlo y contenido mínimo.",
        "Título III. Jornada de trabajo, descansos, horas extraordinarias y control de asistencia.",
        "Título IV. Remuneraciones: forma, lugar y fecha de pago.",
        "Título V. Obligaciones y prohibiciones de los trabajadores.",
        "Título VI. Prevención del acoso laboral, sexual y la violencia en el trabajo (Ley 21.643): protocolo de prevención, canal de denuncia, procedimiento de investigación, medidas de resguardo y sanciones.",
        "Título VII. Igualdad de remuneraciones entre hombres y mujeres y procedimiento de reclamo.",
        "Título VIII. Sanciones: amonestación verbal, escrita o multa de hasta el 25% de la remuneración diaria (Código del Trabajo, art. 154 n°10 y art. 157), y procedimiento para reclamar.",
        "",
        "SEGUNDA PARTE: NORMAS DE HIGIENE Y SEGURIDAD",
        "Título IX. Obligaciones: usar los elementos de protección personal, informar condiciones y actos inseguros, respetar la señalización y los procedimientos de trabajo seguro.",
        "Título X. Prohibiciones: trabajar bajo los efectos del alcohol o drogas, retirar protecciones de máquinas, operar equipos sin autorización.",
        `Título XI. Riesgos de la actividad (${b.actividad}) y sus medidas preventivas, incluidas ${b.tareas}.`,
        ...(c.quimicos ? ["Título XII. Manejo de sustancias químicas: hojas de datos de seguridad, rotulación y almacenamiento."] : []),
        "Título XIII. Procedimiento en caso de accidente del trabajo o de trayecto: aviso inmediato, atención en el organismo administrador y denuncia (DIAT).",
        ...(c.dotacion !== null && c.dotacion > 25 ? ["Título XIV. Comité Paritario de Higiene y Seguridad (obligatorio con más de 25 trabajadores, Ley 16.744, art. 66)."] : []),
        "",
        "DIFUSIÓN: poner en conocimiento de los trabajadores 30 días antes de su vigencia, fijar en dos lugares visibles, entregar copia gratuita a cada trabajador y remitir copia a la Seremi de Salud y a la Dirección del Trabajo (Código del Trabajo, arts. 153 y 156).",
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
      objetivo: `Declarar el compromiso de ${c.empresa} con la seguridad y la salud de sus trabajadores en ${b.actividad}.`,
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
        "Teléfonos de emergencia: Ambulancia 131, Bomberos 132, Carabineros 133 y el organismo administrador de la Ley 16.744.",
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
