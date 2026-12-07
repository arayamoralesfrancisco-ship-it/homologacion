import "server-only";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export type AuditEvent = {
  action: string;
  actorUserId?: string | null;
  organizationId?: string | null;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
};

/** Registra un evento de auditoría. Nunca incluir contraseñas, tokens ni datos personales innecesarios. */
export async function audit(event: AuditEvent) {
  await db.auditLog.create({ data: event });
}
