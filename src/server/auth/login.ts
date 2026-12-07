import "server-only";
import { db } from "../db";
import { audit } from "../audit";
import { DUMMY_HASH, verifyPassword } from "./password";
import { createSession } from "./session";
import { createLoginChallenge } from "./mfa";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_WINDOW_MS = 15 * 60 * 1000;

export type LoginResult =
  | { ok: true; token: string; expiresAt: Date }
  | { ok: false; reason: "mfa"; challengeToken: string; expiresAt: Date }
  | { ok: false; reason: "invalid" | "locked" };

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/**
 * Verifica correo y contraseña. Tras 5 intentos fallidos en 15 minutos el correo
 * queda bloqueado temporalmente. El mensaje al usuario nunca dice si el correo existe.
 */
export async function login(emailInput: string, password: string, ip: string | null, now = new Date()): Promise<LoginResult> {
  const email = normalizeEmail(emailInput);

  const recentFailures = await db.auditLog.count({
    where: { action: "LOGIN_FAILED", entityId: email, createdAt: { gt: new Date(now.getTime() - LOCK_WINDOW_MS) } },
  });
  if (recentFailures >= MAX_FAILED_ATTEMPTS) {
    await audit({ action: "LOGIN_LOCKED", entityType: "email", entityId: email, ip });
    return { ok: false, reason: "locked" };
  }

  const user = await db.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !valid || !user.active) {
    await audit({ action: "LOGIN_FAILED", actorUserId: user?.id ?? null, entityType: "email", entityId: email, ip });
    return { ok: false, reason: "invalid" };
  }

  if (user.mfaEnabledAt) {
    const ch = await createLoginChallenge(user.id, now);
    await audit({ action: "LOGIN_PASSWORD_OK_MFA_PENDING", actorUserId: user.id, entityType: "user", entityId: user.id, ip });
    return { ok: false, reason: "mfa", challengeToken: ch.token, expiresAt: ch.expiresAt };
  }
  const { token, expiresAt } = await createSession(user.id, now);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: now } });
  await audit({ action: "LOGIN_OK", actorUserId: user.id, entityType: "user", entityId: user.id, ip });
  return { ok: true, token, expiresAt };
}
