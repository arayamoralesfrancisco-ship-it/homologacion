import type { Tone } from "@/components/ui/status-pill";

// Estados en lenguaje simple, con su color de semáforo.
export const requestStatus: Record<string, { label: string; tone: Tone }> = {
  EN_ELABORACION: { label: "Estamos preparando tus documentos", tone: "info" },
  INFORMACION_PENDIENTE: { label: "Te falta información", tone: "warn" },
  ENTREGADA: { label: "Entregada", tone: "ok" },
};

export const documentStatus: Record<string, { label: string; tone: Tone }> = {
  EN_REVISION: { label: "En revisión por un profesional", tone: "info" },
  INFORMACION_PENDIENTE: { label: "Esperando información", tone: "warn" },
  ENTREGADO: { label: "Listo para descargar", tone: "ok" },
};
