import "server-only";

/**
 * Articulado del Reglamento Interno de Orden, Higiene y Seguridad (Código del Trabajo, arts. 153 a 157;
 * Ley 16.744, art. 67; Ley 21.643). Borrador que revisa y firma el prevencionista del equipo.
 * Lo que depende de la empresa y no se le preguntó (horarios, pago) queda marcado para completar.
 */
export type RiohsInput = {
  empresa: string;
  rubro: string;
  tareas: string;
  dotacion: number | null;
  quimicos: boolean | null;
  peligrosas: boolean | null;
  licencias: boolean | null;
  exposiciones: boolean | null;
  /** Texto ya armado: «ACHS, organismo administrador de la Ley 16.744» o el genérico. */
  organismo: string;
};

export function riohsArticles(c: RiohsInput, blank: (what: string) => string): string[] {
  let n = 0;
  const art = (text: string) => `Artículo ${++n}. ${text}`;
  const out: string[] = [];
  let t = 0;
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI", "XXII", "XXIII", "XXIV"];
  // Numeración correlativa: los títulos que no aplican al cliente no dejan saltos.
  const title = (name: string) => out.push("", name === "DISPOSICIONES FINALES" ? name : `TÍTULO ${ROMAN[t++]}. ${name}`);
  const add = (...texts: string[]) => out.push(...texts.map(art));

  out.push("PRIMERA PARTE: NORMAS DE ORDEN");

  title("DISPOSICIONES GENERALES");
  add(
    `El presente reglamento regula las condiciones, requisitos, derechos, obligaciones, prohibiciones y, en general, las formas y condiciones de trabajo, higiene y seguridad de todas las personas que laboran como trabajadores dependientes de ${c.empresa} (en adelante, «la empresa»), en sus instalaciones y en las obras o faenas donde preste servicios.`,
    "Este reglamento se considera parte integrante de cada contrato de trabajo y es obligatorio para el trabajador desde su ingreso. La empresa entregará gratuitamente una copia a cada trabajador.",
  );

  title("DEL INGRESO");
  add(
    "Las personas que deseen ingresar a la empresa deberán presentar: cédula de identidad vigente; certificado de antecedentes cuando la naturaleza del cargo lo justifique; certificado de afiliación a AFP y a sistema de salud (Fonasa o Isapre); y los certificados de estudios, títulos o licencias que exija el cargo.",
    "La empresa no podrá condicionar la contratación a la ausencia de obligaciones económicas, ni exigir certificado de embarazo, ni hacer diferencias arbitrarias por raza, color, sexo, edad, estado civil, sindicación, religión, opinión política, nacionalidad, origen social, discapacidad, orientación sexual o identidad de género (Código del Trabajo, art. 2).",
    "Si se comprueba que el trabajador presentó documentos falsos o adulterados para ingresar, ello será causal de terminación del contrato conforme a la ley.",
  );

  title("DEL CONTRATO DE TRABAJO");
  add(
    "El contrato de trabajo se escriturará dentro de los 15 días siguientes a la incorporación del trabajador, o dentro de 5 días si es por obra, trabajo o servicio determinado o de duración inferior a 30 días (Código del Trabajo, art. 9). Se firmará en dos ejemplares, quedando uno en poder del trabajador.",
    "El contrato contendrá, a lo menos, las estipulaciones del artículo 10 del Código del Trabajo: lugar y fecha, individualización de las partes, naturaleza de los servicios y lugar donde se prestarán, monto, forma y período de pago de la remuneración, duración y distribución de la jornada, plazo del contrato y demás pactos acordados.",
    "Toda modificación del contrato se consignará por escrito y será firmada por ambas partes, al dorso de los ejemplares o en documento anexo.",
  );

  title("DE LA JORNADA DE TRABAJO");
  add(
    "La jornada ordinaria de trabajo no excederá el máximo semanal establecido por la ley vigente (Código del Trabajo, art. 22, modificado por la Ley 21.561), distribuida en no más de seis ni menos de cinco días.",
    `Las horas de inicio y término de la jornada y de cada turno serán las siguientes: ${blank("horario de inicio y término de cada turno, y tiempo de colación")}.`,
    "La jornada se dividirá en dos partes, dejándose entre ellas, a lo menos, el tiempo de media hora para la colación, el que no se considera trabajado (Código del Trabajo, art. 34).",
    "Para controlar la asistencia y las horas trabajadas, la empresa llevará un registro de asistencia en libro o sistema electrónico autorizado por la Dirección del Trabajo, que el trabajador deberá registrar personalmente al inicio y término de su jornada (Código del Trabajo, art. 33).",
    "Son horas extraordinarias las que excedan la jornada pactada. Solo podrán pactarse por escrito para atender necesidades o situaciones temporales de la empresa, hasta un máximo de dos horas por día, y se pagarán con un recargo del 50% sobre el sueldo convenido (Código del Trabajo, arts. 31 y 32). No serán horas extraordinarias las trabajadas en compensación de un permiso solicitado por escrito por el trabajador.",
  );

  title("DEL DESCANSO, FERIADO Y PERMISOS");
  add(
    "Los domingos y festivos serán días de descanso, salvo respecto de las actividades autorizadas por ley para trabajar en esos días, en cuyo caso se otorgarán los descansos compensatorios que correspondan (Código del Trabajo, arts. 35 a 38).",
    "Los trabajadores con más de un año de servicio tendrán derecho a un feriado anual de 15 días hábiles con remuneración íntegra, que se otorgará preferentemente en primavera o verano, considerando las necesidades del servicio (Código del Trabajo, art. 67).",
    "Los permisos para ausentarse del trabajo se solicitarán por escrito a la jefatura directa con la mayor anticipación posible. Se otorgarán los permisos legales por nacimiento, fallecimiento, matrimonio o acuerdo de unión civil y demás contemplados en la ley (Código del Trabajo, arts. 66 y siguientes y 195).",
  );

  title("DE LAS LICENCIAS MÉDICAS");
  add(
    "El trabajador enfermo o imposibilitado de asistir al trabajo dará aviso a la empresa, por sí o por medio de un tercero, dentro de las 24 horas siguientes al inicio de su ausencia.",
    "La licencia médica deberá presentarse a la empresa dentro del plazo de dos días hábiles contados desde la fecha de inicio del reposo (DS 3 de 1984 del Ministerio de Salud). Durante la licencia el trabajador no podrá realizar trabajo alguno, remunerado o no.",
    "La empresa podrá verificar que el trabajador cumpla el reposo indicado, y dará aviso al organismo competente si detecta un incumplimiento.",
  );

  title("DE LAS REMUNERACIONES");
  add(
    `Las remuneraciones se pagarán en moneda de curso legal, en períodos que no excedan de un mes, en el lugar, día y forma siguientes: ${blank("día de pago y forma (transferencia, cheque o efectivo)")} (Código del Trabajo, arts. 44 y 55).`,
    "Junto con el pago, la empresa entregará al trabajador una liquidación con el monto pagado, la forma de cálculo y las deducciones efectuadas (Código del Trabajo, art. 54).",
    "De las remuneraciones solo se descontarán los impuestos, las cotizaciones de seguridad social, las cuotas sindicales y las demás deducciones autorizadas por ley o por escrito por el trabajador, dentro de los límites del artículo 58 del Código del Trabajo.",
  );

  title("DE LA IGUALDAD DE REMUNERACIONES");
  add(
    "La empresa dará cumplimiento al principio de igualdad de remuneraciones entre hombres y mujeres que presten un mismo trabajo. No se considerarán arbitrarias las diferencias objetivas fundadas, entre otras razones, en capacidades, calificaciones, idoneidad, responsabilidad o productividad (Código del Trabajo, art. 62 bis).",
    "El trabajador que considere infringido este derecho podrá reclamar por escrito ante la gerencia, que responderá de forma fundada y por escrito dentro de un plazo no mayor a 30 días. Sin perjuicio de ello, podrá recurrir a la Inspección del Trabajo o a los tribunales.",
  );

  title("DE LAS OBLIGACIONES");
  add(
    "Son obligaciones de los trabajadores: (a) cumplir el contrato de trabajo y este reglamento; (b) desempeñar su labor con diligencia y colaborar con la buena marcha de la empresa; (c) ser respetuosos con sus superiores, compañeros y personas con quienes se relacionen en el trabajo; (d) llegar puntualmente y registrar su asistencia; (e) cuidar los bienes, herramientas y equipos de la empresa; (f) dar aviso de cualquier anomalía en sus labores; (g) informar los cambios de domicilio o de datos personales; y (h) guardar reserva de la información confidencial de la empresa y de sus clientes.",
    "Son obligaciones de la empresa: (a) respetar la dignidad de los trabajadores; (b) pagar las remuneraciones y cotizaciones en los plazos legales; (c) proteger eficazmente la vida y salud de los trabajadores (Código del Trabajo, art. 184); (d) garantizar un ambiente laboral libre de acoso y violencia; y (e) escuchar y responder las peticiones y reclamos de los trabajadores.",
  );

  title("DE LAS PROHIBICIONES");
  add(
    "Queda prohibido a los trabajadores: (a) faltar al trabajo o abandonarlo sin causa justificada o sin permiso; (b) presentarse al trabajo bajo la influencia del alcohol o de drogas, o consumirlos en el lugar de trabajo; (c) introducir armas al lugar de trabajo; (d) realizar actividades ajenas a sus labores durante la jornada; (e) usar herramientas, vehículos o bienes de la empresa en beneficio propio sin autorización; (f) adulterar el registro de asistencia o registrar la de otro trabajador; (g) ejecutar actos de acoso laboral, acoso sexual o violencia en el trabajo; y (h) fumar en lugares cerrados de trabajo (Ley 20.105).",
  );

  title("DE LA PREVENCIÓN DEL ACOSO LABORAL, SEXUAL Y LA VIOLENCIA EN EL TRABAJO (LEY 21.643)");
  add(
    "Las relaciones laborales deben fundarse en un trato libre de violencia, compatible con la dignidad de la persona y con perspectiva de género. Para estos efectos se entenderá por: (a) acoso sexual: requerimientos de carácter sexual no consentidos que amenacen o perjudiquen la situación laboral o las oportunidades en el empleo; (b) acoso laboral: toda conducta que constituya agresión u hostigamiento, ejercida por el empleador o por uno o más trabajadores, por cualquier medio, que tenga como resultado el menoscabo, maltrato o humillación, o que amenace o perjudique la situación laboral, ya sea que se manifieste una sola vez o de manera reiterada; y (c) violencia en el trabajo: conductas que afecten a los trabajadores con ocasión de la prestación de servicios, ejercidas por terceros ajenos a la relación laboral, como clientes o proveedores (Código del Trabajo, art. 2).",
    "La empresa cuenta con un protocolo de prevención del acoso laboral, sexual y de la violencia en el trabajo, que identifica los riesgos, las medidas para prevenirlos y los mecanismos de seguimiento, y que se entrega a cada trabajador junto con este reglamento.",
    "Toda persona afectada podrá presentar su denuncia, por escrito o verbalmente, a la gerencia o a quien esta designe, o directamente ante la Inspección del Trabajo. Si la denuncia es verbal, se levantará un acta que será firmada por el denunciante.",
    "Recibida la denuncia, la empresa adoptará de inmediato medidas de resguardo, como la separación de espacios físicos o la redistribución de la jornada, considerando la gravedad de los hechos y las posibilidades derivadas de las condiciones de trabajo. Además, ofrecerá a la persona afectada la atención psicológica temprana del organismo administrador de la Ley 16.744.",
    "La empresa podrá investigar internamente o remitir la denuncia a la Inspección del Trabajo dentro de tres días hábiles. La investigación interna constará por escrito, será reservada, garantizará que ambas partes sean oídas y puedan presentar pruebas, y deberá concluir en un plazo máximo de 30 días. Sus conclusiones se remitirán a la Inspección del Trabajo.",
    "Una vez conocido el pronunciamiento de la Inspección del Trabajo o vencido su plazo, la empresa dispondrá y aplicará las medidas o sanciones que correspondan dentro de los 15 días siguientes. Las sanciones podrán ser las del título «De las sanciones y multas» o, si los hechos son graves, la terminación del contrato conforme al artículo 160 del Código del Trabajo. Queda prohibida toda represalia contra quien denuncie o declare como testigo.",
  );

  title("DE LAS SANCIONES Y MULTAS");
  add(
    "Las infracciones a este reglamento se sancionarán, según su gravedad, con: (a) amonestación verbal; (b) amonestación escrita con copia a la Inspección del Trabajo; o (c) multa de hasta el 25% de la remuneración diaria del infractor (Código del Trabajo, art. 154 n°10).",
    "Las multas se destinarán a incrementar los fondos de bienestar de la empresa o, a falta de estos, al Servicio Nacional de Capacitación y Empleo (Código del Trabajo, art. 157). El trabajador podrá reclamar de la aplicación de la multa ante la Inspección del Trabajo.",
  );

  title("DE LAS PETICIONES Y RECLAMOS");
  add(
    "Las peticiones, consultas o reclamos de los trabajadores se presentarán por escrito a la jefatura directa o a la gerencia, que deberá responder dentro de un plazo de 10 días hábiles.",
  );

  if (c.dotacion !== null && c.dotacion >= 100) {
    title("DE LA INCLUSIÓN LABORAL");
    add("La empresa dará cumplimiento a la obligación de contratar o mantener contratadas personas con discapacidad o asignatarias de pensión de invalidez en la proporción que establece la Ley 21.015, y adoptará los ajustes necesarios para su desempeño.");
  }

  out.push("", "SEGUNDA PARTE: NORMAS DE HIGIENE Y SEGURIDAD");

  title("DISPOSICIONES GENERALES DE SEGURIDAD");
  add(
    "Esta parte del reglamento se dicta en cumplimiento del artículo 67 de la Ley 16.744 y tiene por objeto prevenir los accidentes del trabajo y las enfermedades profesionales.",
    `La empresa está afiliada a ${c.organismo.startsWith("el ") ? "un organismo administrador del seguro de la Ley 16.744" : c.organismo}, al que deberán acudir los trabajadores en caso de accidente del trabajo, de trayecto o de enfermedad profesional.`,
  );

  title("OBLIGACIONES DE HIGIENE Y SEGURIDAD");
  add(
    "Todo trabajador está obligado a: (a) conocer y cumplir las normas de seguridad, los procedimientos de trabajo seguro y las instrucciones recibidas; (b) usar correctamente los elementos de protección personal que se le entreguen y mantenerlos en buen estado; (c) informar de inmediato a su jefatura las condiciones o acciones inseguras que observe; (d) mantener ordenado y limpio su lugar de trabajo; (e) participar en las capacitaciones, inducciones y simulacros; y (f) respetar la señalización.",
    "La empresa proporcionará gratuitamente a sus trabajadores los elementos de protección personal adecuados al riesgo, con certificación de calidad, y los repondrá cuando se deterioren (Ley 16.744, art. 68).",
    "La empresa informará a cada trabajador, antes de iniciar sus labores, los riesgos de su trabajo, las medidas preventivas y los métodos de trabajo correctos (DS 44 de 2024).",
    "El trabajador que sufra cualquier lesión, por leve que sea, deberá informarlo de inmediato a su jefatura directa.",
  );

  title("PROHIBICIONES DE HIGIENE Y SEGURIDAD");
  add(
    "Queda prohibido a los trabajadores: (a) retirar o dejar sin funcionamiento las protecciones de máquinas y equipos; (b) operar máquinas, vehículos o equipos sin autorización o sin la capacitación requerida; (c) reparar equipos energizados sin el bloqueo correspondiente; (d) ingresar a zonas restringidas sin autorización; (e) trabajar sin los elementos de protección personal exigidos; (f) correr, jugar o hacer bromas que pongan en riesgo a otras personas; y (g) ocultar o no informar un accidente.",
  );

  title("RIESGOS DE LA ACTIVIDAD Y SUS MEDIDAS PREVENTIVAS");
  add(
    `Los riesgos propios de ${c.rubro}, incluidos los de ${c.tareas}, y sus medidas de control son los que se indican en la matriz de identificación de peligros y evaluación de riesgos de la empresa, que forma parte de este reglamento y se informa a cada trabajador.`,
    "Manejo manual de carga: ningún trabajador podrá cargar o levantar manualmente pesos superiores a 25 kilos. Las mujeres y los menores de 18 años no podrán cargar más de 20 kilos, y las trabajadoras embarazadas no podrán realizar estas tareas (Código del Trabajo, arts. 211-H a 211-J, Ley 20.949).",
    "Radiación ultravioleta: los trabajadores expuestos al sol recibirán protector solar, ropa y elementos para protegerse, e información sobre este riesgo (Ley 20.096).",
  );
  if (c.peligrosas) {
    add(
      "Tareas de alto riesgo: los trabajos en altura, con energía eléctrica, excavaciones, espacios confinados u operaciones de izaje solo se ejecutarán con permiso de trabajo, análisis de riesgo de la tarea y personal capacitado. En trabajos en altura será obligatorio el uso de arnés de seguridad conectado a un punto de anclaje.",
    );
  }
  if (c.quimicos) {
    add(
      "Sustancias químicas: antes de usar un producto químico el trabajador deberá conocer su hoja de datos de seguridad. Los envases estarán rotulados, y está prohibido trasvasijar productos a envases sin rotular o de alimentos.",
    );
  }
  if (c.licencias) {
    add(
      "Conducción y operación de maquinaria: solo podrán conducir vehículos u operar maquinaria los trabajadores autorizados por la empresa que cuenten con la licencia vigente que exija la ley, respetando los límites de velocidad y las normas de tránsito.",
    );
  }
  if (c.exposiciones) {
    add(
      "Agentes de riesgo para la salud: los trabajadores expuestos a ruido, sílice u otros agentes participarán en los programas de vigilancia de salud del organismo administrador y en las evaluaciones que se realicen.",
    );
  }

  title("DEL DERECHO A INTERRUMPIR LAS LABORES");
  add(
    "Si en el lugar de trabajo sobreviene un riesgo grave e inminente para la vida o salud de los trabajadores, el trabajador tendrá derecho a interrumpir sus labores y, de ser necesario, abandonar el lugar, informando de inmediato a su jefatura. No podrá ser objeto de represalias por ejercer este derecho (Código del Trabajo, art. 184 bis).",
  );

  title("PROCEDIMIENTO EN CASO DE ACCIDENTE");
  add(
    "En caso de accidente del trabajo, el trabajador o quien lo presencie dará aviso inmediato a la jefatura directa. La empresa trasladará al accidentado al centro de atención del organismo administrador y presentará la Denuncia Individual de Accidente del Trabajo (DIAT). Si la empresa no la presenta, podrán hacerlo el trabajador, sus familiares, el Comité Paritario o el médico tratante (Ley 16.744, art. 76).",
    "En caso de accidente de trayecto, ocurrido en el recorrido directo entre la casa y el trabajo, el trabajador deberá acreditarlo mediante parte de Carabineros, constancia, certificado de atención u otros medios de prueba.",
    "En caso de accidente grave o fatal, la empresa suspenderá de inmediato la faena afectada, evacuará si es necesario e informará a la Inspección del Trabajo y a la Seremi de Salud, conforme a las instrucciones de la Superintendencia de Seguridad Social.",
    "Todo accidente e incidente será investigado para determinar sus causas y adoptar medidas que eviten que se repita.",
  );

  if (c.dotacion !== null && c.dotacion > 25) {
    title("DEL COMITÉ PARITARIO DE HIGIENE Y SEGURIDAD");
    add(
      "En toda faena, sucursal o agencia con más de 25 trabajadores se constituirá un Comité Paritario de Higiene y Seguridad, integrado por tres representantes de la empresa y tres de los trabajadores, con sus respectivos suplentes, que tendrá las funciones que le asignan la Ley 16.744 (art. 66) y su reglamento.",
    );
  }

  title("DISPOSICIONES FINALES");
  add(
    "El presente reglamento entrará en vigencia 30 días después de haber sido puesto en conocimiento de los trabajadores y fijado en dos lugares visibles del establecimiento. Se remitirá una copia a la Seremi de Salud y a la Dirección del Trabajo (Código del Trabajo, arts. 153 y 156).",
    "Este reglamento se revisará al menos una vez al año o cuando cambien las condiciones de trabajo o la legislación.",
  );

  return out;
}
