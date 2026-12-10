import "server-only";
import { db } from "../db";
import { audit } from "../audit";
import { DUMMY_HASH, verifyPassword } from "./password";
import { createSession } from "./session";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILED_PER_IP = 20; // contra quien prueba muchos correos desde una misma conexión

export type LoginResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; reason: "invalid" | "locked" };

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/**
 * Verifica correo y contraseña. Tras 5 intentos fallidos en 15 minutos el correo queda bloqueado,
 * pero solo para esa conexión: así un tercero no puede dejar afuera al dueño de la cuenta.
 * Una conexión con 20 fallos (en cualquier correo) también queda bloqueada.
 * El mensaje al usuario nunca dice si el correo existe.
 */
export async function login(emailInput: string, password: string, ip: string | null, now = new Date()): Promise<LoginResult> {
  const email = normalizeEmail(emailInput);

  const since = { gt: new Date(now.getTime() - LOCK_WINDOW_MS) };
  const [emailFailures, ipFailures] = await Promise.all([
    db.auditLog.count({ where: { action: "LOGIN_FAILED", entityId: email, ip, createdAt: since } }),
    ip ? db.auditLog.count({ where: { action: "LOGIN_FAILED", ip, createdAt: since } }) : 0,
  ]);
  if (emailFailures >= MAX_FAILED_ATTEMPTS || ipFailures >= MAX_FAILED_PER_IP) {
    await audit({ action: "LOGIN_LOCKED", entityType: "email", entityId: email, ip });
    return { ok: false, reason: "locked" };
  }

  const user = await db.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !valid || !user.active) {
    await audit({ action: "LOGIN_FAILED", actorUserId: user?.id ?? null, entityType: "email", entityId: email, ip });
    return { ok: false, reason: "invalid" };
  }

  const { token, expiresAt } = await createSession(user.id, now);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });
  await audit({ action: "LOGIN_OK", actorUserId: user.id, entityType: "user", entityId: user.id, ip });
  return { ok: true, token, expiresAt };
}
