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

export const itemStatusLabel = {
  NO_CORRESPONDE: "No corresponde",
  POR_CONFIRMAR: "Por confirmar si corresponde",
  FALTA: "Falta el documento",
  VENCIDO: "Documento vencido",
  EN_REVISION: "En revisión",
  APROBADO: "Aprobado",
  OBSERVADO: "Con observaciones",
  RECHAZADO: "Rechazado",
} as const;

export const reviewOutcomeLabel = { APROBADO: "Aprobado", OBSERVADO: "Con observaciones", RECHAZADO: "Rechazado" } as const;

export const habilitationLabel = {
  HABILITADO: "Habilitado",
  NO_HABILITADO: "No habilitado",
  SIN_DECISION: "Sin decisión todavía",
  REQUIERE_REVISION: "Requiere revisión",
} as const;

/** Nombre en lenguaje simple de cada evento de auditoría. */
export const auditActionLabel: Record<string, string> = {
  APPLICABILITY_DECIDED: "Decidió si un requisito corresponde",
  ASSIGNMENT_CREATED: "Asignó un trabajador a un contrato",
  CATALOG_IMPORTED: "Importó el catálogo de requisitos",
  COMPANY_BOOK_SHARED: "Compartió los documentos legales con una mandante",
  COMPANY_BOOK_UNSHARED: "Dejó de compartir los documentos legales",
  COMPANY_HOMOLOGATION_DECIDED: "Decidió la homologación de una empresa",
  COMPANY_PROFILE_UPDATED: "Actualizó los datos de la empresa",
  CONTRACT_CREATED: "Creó un contrato",
  ACCOUNT_REGISTERED: "Se registró como cliente",
  EVIDENCE_DOWNLOADED: "Descargó un documento",
  EVIDENCE_INTEGRITY_FAILED: "Falla de integridad de un documento",
  EVIDENCE_RETIRED: "Retiró un documento",
  EVIDENCE_REVIEWED: "Revisó un documento",
  EVIDENCE_UPLOADED: "Cargó un documento",
  INVITATION_ACCEPTED: "Aceptó una invitación",
  INVITATION_CREATED: "Invitó a una persona",
  INVITATION_REVOKED: "Anuló una invitación",
  LOGIN_FAILED: "Ingreso fallido",
  PROFESSIONAL_ROLE_GRANTED: "Se sumó al equipo de revisión",
  SERVICE_CLIENT_REPLIED: "Respondió al equipo",
  SERVICE_DOCUMENT_APPROVED: "Entregó un documento firmado",
  SERVICE_SIGNED_FILE_ATTACHED: "Adjuntó un documento firmado",
  PROFESSIONAL_PROFILE_UPDATED: "Actualizó su registro SEREMI o su foto",
  SERVICE_DOCUMENT_DOWNLOADED: "Descargó un documento entregado",
  SERVICE_DOCUMENT_EDITED: "Editó una propuesta de documento",
  SERVICE_DOCUMENT_INTEGRITY_FAILED: "Falla de integridad de un documento entregado",
  SERVICE_INFO_REQUESTED: "Pidió información al cliente",
  SERVICE_REQUEST_CREATED: "Pidió documentos",
  LOGIN_LOCKED: "Ingreso bloqueado por intentos",
  LOGIN_OK: "Ingresó",
  // MFA_* y LOGIN_PASSWORD_OK_MFA_PENDING: la verificación en dos pasos se quitó, pero quedan en la auditoría histórica.
  LOGIN_PASSWORD_OK_MFA_PENDING: "Contraseña correcta, falta el código",
  LOGOUT: "Salió",
  MANDANTE_REQUIREMENT_CREATED: "Creó un requisito propio",
  MEMBER_REMOVED: "Quitó a una persona de la empresa",
  MEMBER_ROLE_CHANGED: "Cambió el rol de una persona",
  MFA_DISABLED: "Desactivó la verificación en dos pasos",
  MFA_ENABLED: "Activó la verificación en dos pasos",
  MFA_FAILED: "Código de verificación incorrecto",
  MFA_RECOVERY_CODE_USED: "Usó un código de recuperación",
  ORGANIZATION_CREATED: "Creó una empresa",
  PASSWORD_CHANGED: "Cambió su contraseña",
  PASSWORD_RESET_CREATED: "Creó un enlace para nueva contraseña",
  PASSWORD_RESET_REQUESTED: "Pidió un enlace para nueva contraseña",
  PASSWORD_RESET_USED: "Definió una contraseña nueva con un enlace",
  RELATIONSHIP_CREATED: "Vinculó una mandante y una contratista",
  RELATIONSHIP_STATUS_CHANGED: "Cambió el estado de un vínculo",
  REPORT_EXPORTED: "Descargó un informe",
  WORKER_CREATED: "Registró un trabajador",
  WORKER_HABILITATION_DECIDED: "Decidió la habilitación de un trabajador",
};

/** Tipo de cliente visible: la subcontratista se guarda como contratista con una marca. */
export function orgTypeLabel(o: { kind: "MANDANTE" | "CONTRATISTA"; isSubcontractor?: boolean }) {
  return o.kind === "MANDANTE" ? "Mandante" : o.isSubcontractor ? "Subcontratista" : "Contratista";
}
