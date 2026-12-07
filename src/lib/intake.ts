/** Preguntas del levantamiento de información de prevención de riesgos (compartidas por el formulario y el servidor). */

export const ROLE_ROWS = 8;
export const CENTER_ROWS = 5;

export const DOCS = [
  { key: "RIOHS", label: "Reglamento Interno (de Orden, Higiene y Seguridad)" },
  { key: "IPER", label: "Matriz de identificación de peligros y evaluación de riesgos (IPER)" },
  { key: "PROGRAMA", label: "Programa de trabajo preventivo" },
  { key: "PTS", label: "Procedimientos de trabajo seguro" },
  { key: "IRL", label: "Información de riesgos laborales (IRL) entregada a los trabajadores" },
  { key: "CAPACITACION", label: "Registros de capacitación" },
] as const;

export const RISKS = [
  { key: "ALTURA", label: "Trabajos en altura" },
  { key: "RUIDO", label: "Exposición a ruido" },
  { key: "QUIMICOS", label: "Sustancias químicas" },
  { key: "ELECTRICO", label: "Riesgos eléctricos" },
  { key: "CARGAS", label: "Manipulación manual de cargas" },
  { key: "MAQUINARIA", label: "Maquinaria o equipos" },
  { key: "TEMPERATURAS", label: "Temperaturas extremas" },
  { key: "VEHICULOS", label: "Conducción de vehículos" },
  { key: "UV", label: "Radiación UV (trabajo al aire libre)" },
  { key: "SILICE", label: "Polvo o sílice" },
  { key: "ESPACIOS", label: "Espacios confinados" },
  { key: "CALIENTE", label: "Trabajos en caliente (soldadura, corte)" },
] as const;

export const REQUESTS = [
  { key: "CARPETA", label: "Carpeta de arranque" },
  { key: "DOCUMENTACION", label: "Documentación específica" },
  { key: "AUDITORIAS", label: "Auditorías" },
  { key: "OTROS", label: "Otros requisitos de prevención" },
] as const;

export const ORGANISMOS = [
  { key: "ACHS", label: "ACHS" },
  { key: "MUTUAL", label: "Mutual de Seguridad" },
  { key: "IST", label: "IST" },
  { key: "ISL", label: "ISL" },
  { key: "NO_SABE", label: "No sé" },
] as const;

export type DocState = "SI" | "EN_PROCESO" | "NO";

export const DOC_STATE_LABEL: Record<DocState, string> = { SI: "Sí, la tenemos", EN_PROCESO: "En proceso", NO: "No la tenemos" };

export type IntakeAnswers = {
  empresa: { razonSocial: string; rut: string | null; domicilio: string; representante: string; representanteRut: string | null };
  trabajadores: { actuales: number | null; proximos: number | null };
  cargos: { cargo: string; funciones: string; cantidad: number | null }[];
  actividad: { rubro: string; servicios: string };
  centros: { tipo: "ACTUAL" | "PROXIMO"; direccion: string; comuna: string; mandante: string }[];
  organismo: { nombre: "ACHS" | "MUTUAL" | "IST" | "ISL" | "NO_SABE" | null; asesoria: "SI" | "NO" | "NO_SABE" | null };
  documentos: Record<string, DocState | null>;
  documentosOtros: string;
  riesgos: string[];
  riesgosOtros: string;
  mandante: { trabaja: "SI" | "NO" | null; nombres: string; solicitudes: string[]; detalle: string };
  plazos: { inicio: string | null; entrega: string | null };
  comentarios: string;
};
