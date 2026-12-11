/**
 * Documentos que el cliente puede buscar y pedir. Todos los prepara y firma el prevencionista habilitado.
 * - code: cómo se guarda el documento.
 * - base: plantilla del catálogo (DL-xx) que se usa para el borrador de ayuda; sin base, el borrador es una guía genérica.
 * - also: otras palabras con que el cliente lo puede buscar.
 */
export type DocumentoBuscable = { code: string; title: string; base?: string; also?: string };

export const DOCUMENTOS: DocumentoBuscable[] = [
  // Hoja «Checklist legal de ingreso del trabajador» (solo lo que prepara el prevencionista)
  { code: "CI-09", title: "Registro de información de riesgos laborales (IRL) al ingreso", base: "DL-12", also: "irl das odi informar riesgos ingreso trabajador" },
  { code: "CI-10", title: "Registro de inducción específica del puesto u obra", base: "DL-13", also: "induccion puesto obra ingreso" },
  { code: "CI-11", title: "Difusión de la matriz IPER al trabajador", base: "DL-05", also: "matriz iper miper difusion ingreso" },
  { code: "CI-12", title: "Difusión de los procedimientos de trabajo seguro (PTS)", base: "DL-09", also: "procedimiento trabajo seguro pts difusion ingreso" },
  { code: "CI-13", title: "Registro de entrega de EPP con tallas y firmas", base: "DL-11", also: "epp entrega elementos proteccion ingreso" },
  { code: "CI-14", title: "Ficha de certificación y reposición de EPP", base: "DL-10", also: "epp certificacion reposicion" },
  { code: "CI-15", title: "Registro de capacitación de ingreso (curso de 8 horas)", base: "DL-14", also: "capacitacion 8 horas ingreso curso" },
  { code: "CI-16", title: "Verificación de aptitud para tareas especiales", also: "aptitud examen preocupacional altura geografica" },
  { code: "CI-17", title: "Instructivo de accidentes, primeros auxilios y derivación a la mutual", also: "accidentes primeros auxilios derivacion mutual instructivo" },
  { code: "CI-18", title: "Registro de inducción de ingreso a obra y reglas del mandante", base: "DL-13", also: "induccion obra mandante acceso ingreso" },
  { code: "CI-19", title: "Registro de licencias y autorizaciones para equipos y vehículos", base: "DL-26", also: "licencias autorizaciones equipos vehiculos" },
  { code: "CI-20", title: "Constancia de entrega del Reglamento Interno al trabajador", base: "DL-03", also: "riohs reglamento interno entrega recepcion" },
  { code: "CI-21", title: "Registro de reinducción por cambio de tarea o proceso", base: "DL-13", also: "reinduccion cambio tarea proceso" },
  { code: "CI-22", title: "Autorización para tareas críticas (altura, izaje, espacios confinados)", base: "DL-26", also: "autorizacion tareas criticas altura izaje confinado" },
  { code: "CI-23", title: "Carpeta individual del trabajador (inducciones, EPP y capacitaciones)", also: "carpeta individual trabajador respaldo" },
  // Reglamentos y política
  { code: "DL-02", title: "Reglamento Interno de Orden, Higiene y Seguridad (RIOHS)", also: "reglamento interno riohs rioh" },
  { code: "DL-03", title: "Comprobante de entrega del Reglamento Interno", also: "riohs entrega difusion recepcion" },
  { code: "LK-01", title: "Protocolo de prevención del acoso laboral, sexual y la violencia (Ley Karin)", also: "ley karin 21643 acoso violencia" },
  { code: "DL-04", title: "Política de Seguridad y Salud en el Trabajo", also: "politica sst" },
  // Matrices
  { code: "DL-05", title: "Matriz IPER (identificación de peligros y evaluación de riesgos)", also: "matriz iper miper riesgos peligros" },
  { code: "MR-01", title: "Matriz de riesgos por cargo", base: "DL-05", also: "matriz riesgos cargo puesto" },
  { code: "HP-03", title: "Matriz de requisitos legales", also: "matriz legal normativa leyes" },
  { code: "HP-04", title: "Matriz de EPP por cargo", also: "matriz epp elementos proteccion personal cargo" },
  // Procedimientos de trabajo seguro (PTS)
  { code: "DL-09", title: "Procedimiento de Trabajo Seguro (PTS) general", also: "procedimiento trabajo seguro pts general" },
  { code: "PTS-01", title: "Procedimiento de Trabajo Seguro (PTS) específico de una tarea", base: "DL-09", also: "procedimiento trabajo seguro pts especifico tarea" },
  { code: "PTS-02", title: "Procedimiento de trabajo en altura", base: "DL-09", also: "procedimiento trabajo seguro pts altura arnes andamio" },
  { code: "PTS-03", title: "Procedimiento de manejo manual de cargas", base: "DL-09", also: "procedimiento trabajo seguro pts manejo manual carga mmc levantamiento" },
  { code: "PTS-04", title: "Procedimiento de trabajo en espacios confinados", base: "DL-09", also: "procedimiento trabajo seguro pts espacio confinado" },
  { code: "PTS-05", title: "Procedimiento de trabajos en caliente (soldadura y corte)", base: "DL-09", also: "procedimiento trabajo seguro pts soldadura corte caliente" },
  { code: "PTS-06", title: "Procedimiento de trabajo con energía eléctrica (bloqueo y etiquetado)", base: "DL-09", also: "procedimiento trabajo seguro pts electrico electricidad bloqueo loto" },
  { code: "PTS-07", title: "Procedimiento de excavaciones y zanjas", base: "DL-09", also: "procedimiento trabajo seguro pts excavacion zanja" },
  { code: "PTS-08", title: "Procedimiento de izaje y maniobras con grúa", base: "DL-09", also: "procedimiento trabajo seguro pts izaje grua rigger" },
  { code: "PTS-09", title: "Procedimiento de uso de herramientas manuales y eléctricas", base: "DL-09", also: "procedimiento trabajo seguro pts herramientas" },
  { code: "PTS-10", title: "Procedimiento de manejo de sustancias peligrosas", base: "DL-09", also: "procedimiento trabajo seguro pts quimicos sustancias peligrosas" },
  { code: "PTS-11", title: "Procedimiento de conducción de vehículos y maquinaria", base: "DL-09", also: "procedimiento trabajo seguro pts conduccion vehiculos maquinaria" },
  { code: "DL-10", title: "Procedimiento de selección, uso y reposición de EPP", also: "procedimiento epp elementos proteccion" },
  { code: "HP-07", title: "Procedimiento de investigación de accidentes e incidentes", also: "procedimiento investigacion accidente incidente" },
  { code: "HP-01", title: "Análisis Seguro de Trabajo (AST) por tarea", also: "ast art analisis seguro trabajo tarea" },
  // Información, inducción y capacitación
  { code: "DL-12", title: "IRL por cargo (Información de Riesgos Laborales)", also: "irl das odi obligacion informar riesgos cargo" },
  { code: "DL-13", title: "Registro de inducción", also: "induccion hombre nuevo" },
  { code: "DL-14", title: "Registro de capacitación", also: "capacitacion registro" },
  { code: "HP-06", title: "Programa anual de capacitación", also: "capacitacion programa anual" },
  { code: "HP-10", title: "Registro de charlas de seguridad (charla de 5 minutos)", also: "charla 5 minutos diaria" },
  // EPP
  { code: "DL-11", title: "Registro de entrega de EPP", also: "epp entrega registro elementos proteccion" },
  // Planes y programas
  { code: "DL-06", title: "Programa de Trabajo en Prevención de Riesgos", also: "programa prevencion anual" },
  { code: "DL-07", title: "Plan de emergencia y evacuación", also: "plan emergencia evacuacion desastres" },
  { code: "DL-08", title: "Mapa de riesgos", also: "mapa riesgos" },
  { code: "HP-02", title: "Plan de Seguridad y Salud en el Trabajo de la obra o faena", also: "plan sst obra faena seguridad" },
  { code: "HP-05", title: "Programa de inspecciones y observaciones planeadas", also: "inspecciones observaciones programa" },
  { code: "HP-11", title: "Lista de verificación (check list) de equipos y herramientas", also: "check list checklist verificacion equipos herramientas" },
  // Accidentes y estadísticas
  { code: "DL-15", title: "Registro de accidentes e incidentes", also: "accidentes incidentes registro" },
  { code: "HP-08", title: "Informe de investigación de accidente", also: "informe investigacion accidente" },
  { code: "HP-09", title: "Informe de estadísticas de accidentabilidad", also: "estadisticas accidentabilidad siniestralidad tasa" },
  // Salud ocupacional y protocolos MINSAL
  { code: "DL-27", title: "Programa de protocolos MINSAL", also: "protocolos minsal" },
  { code: "PM-01", title: "Protocolo PREXOR (ruido)", base: "DL-27", also: "protocolo prexor ruido minsal" },
  { code: "PM-02", title: "Protocolo PLANESI (sílice)", base: "DL-27", also: "protocolo planesi silice polvo minsal" },
  { code: "PM-03", title: "Protocolo TMERT (trastornos musculoesqueléticos)", base: "DL-27", also: "protocolo tmert musculoesqueletico minsal" },
  { code: "PM-04", title: "Protocolo de radiación UV de origen solar", base: "DL-27", also: "protocolo uv radiacion sol minsal" },
  { code: "PM-05", title: "Protocolo de riesgos psicosociales (CEAL-SM)", base: "DL-27", also: "protocolo psicosocial ceal istas minsal" },
  { code: "PM-06", title: "Protocolo de manejo manual de carga", base: "DL-27", also: "protocolo manejo manual carga mmc minsal" },
  { code: "DL-17", title: "Programa de vigilancia ambiental y de salud", also: "vigilancia salud ambiental" },
  { code: "DL-29", title: "Registro de entrega de Hojas de Datos de Seguridad (HDS)", also: "hds hoja datos seguridad quimicos" },
  // Organización preventiva
  { code: "DL-18", title: "Comité Paritario: constitución y actas", also: "comite paritario cphs actas" },
  { code: "DL-19", title: "Designación del Delegado de Seguridad y Salud en el Trabajo", also: "delegado seguridad" },
  { code: "DL-20", title: "Departamento de Prevención de Riesgos", also: "departamento prevencion experto" },
  { code: "DL-26", title: "Registro de licencias y competencias especiales", also: "licencias competencias certificaciones" },
  // Contratistas y homologación
  { code: "DL-28", title: "Coordinación de actividades preventivas con contratistas", also: "contratistas subcontratistas coordinacion" },
  { code: "HP-13", title: "Reglamento Especial para Empresas Contratistas y Subcontratistas", also: "reglamento especial contratistas ds 76" },
  { code: "HP-14", title: "Sistema de Gestión de la Seguridad y Salud de la faena", also: "sistema gestion sst faena ds 76" },
  { code: "HP-12", title: "Informe de cumplimiento para homologación", also: "homologacion acreditacion informe cumplimiento" },
];

/** Código de un documento que el cliente pidió escribiendo su nombre (no está en la lista). */
export const A_MEDIDA = "AM";

export const documentoByCode = new Map(DOCUMENTOS.map((d) => [d.code, d]));

/** Las dos hojas del checklist de homologación (Excel del cliente) y los demás documentos de prevención. */
export const GRUPOS = [
  { id: "ingreso", title: "Checklist legal de ingreso del trabajador" },
  { id: "legales", title: "Documentos legales" },
  { id: "otros", title: "Otros documentos de prevención" },
] as const;
export const grupoDe = (code: string): (typeof GRUPOS)[number]["id"] => (code.startsWith("CI-") ? "ingreso" : code.startsWith("DL-") ? "legales" : "otros");

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Busca por cada palabra escrita en el nombre y los sinónimos («pts altura», «matriz», «riohs»). */
export function buscarDocumentos(query: string, limit = 100) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return DOCUMENTOS.filter((d) => {
    const text = norm(`${d.title} ${d.also ?? ""}`);
    return words.every((w) => text.includes(w));
  }).slice(0, limit);
}
