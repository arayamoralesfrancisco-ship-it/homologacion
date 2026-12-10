import type { Tone } from "@/components/ui/status-pill";

export const roleName = { PREVENCIONISTA: "Prevencionista", ABOGADO: "Abogado" } as const;

export const teamDocStatus: Record<string, { label: string; tone: Tone }> = {
  EN_REVISION: { label: "Por revisar", tone: "info" },
  INFORMACION_PENDIENTE: { label: "Esperando al cliente", tone: "warn" },
  ENTREGADO: { label: "Aprobado y entregado", tone: "ok" },
};

export const teamRequestStatus: Record<string, { label: string; tone: Tone }> = {
  EN_ELABORACION: { label: "En elaboración", tone: "info" },
  INFORMACION_PENDIENTE: { label: "Esperando al cliente", tone: "warn" },
  ENTREGADA: { label: "Entregada", tone: "ok" },
};
