// Textos en lenguaje simple para los estados y roles (nunca mostrar los códigos internos).

export const roleLabel = {
  ORG_ADMIN: "Administrador",
  EVALUADOR: "Evaluador",
  ENCARGADO_DOCUMENTAL: "Encargado documental",
  LECTOR: "Solo lectura",
} as const;

export const kindLabel = { MANDANTE: "Mandante", CONTRATISTA: "Contratista" } as const;

export const contractStatusLabel = {
  BORRADOR: "Borrador",
  VIGENTE: "Vigente",
  SUSPENDIDO: "Suspendido",
  TERMINADO: "Terminado",
} as const;

export const relationshipStatusLabel = { ACTIVA: "Activa", SUSPENDIDA: "Suspendida", TERMINADA: "Terminada" } as const;

export function formatDate(d: Date | null | undefined) {
  return d ? new Intl.DateTimeFormat("es-CL", { timeZone: "UTC" }).format(d) : "—";
}
