import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "../db";
import { audit } from "../audit";
import { decrypt, encrypt, newToken, sha256 } from "../crypto";
import { generateSecret, otpauthUri, verifyTotp } from "./totp";
import { verifyPassword } from "./password";
import { createSession } from "./session";

export const CHALLENGE_TTL_MS = 5 * 60 * 1000;
export const MAX_CHALLENGE_ATTEMPTS = 5;

export class MfaError extends Error {}

/** Paso 1 de la activación: genera un secreto nuevo (aún no activo). */
export async function startMfaEnrollment(userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.mfaEnabledAt) throw new MfaError("La verificación en dos pasos ya está activa.");
  const secret = generateSecret();
  await db.user.update({ where: { id: userId }, data: { mfaSecretEnc: encrypt(secret), mfaLastStep: null } });
  return { secret, uri: otpauthUri(secret, user.email) };
}

/** Paso 2: confirma con un código de la aplicación. Devuelve 8 códigos de recuperación (se muestran una sola vez). */
export async function confirmMfaEnrollment(userId: string, code: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.mfaEnabledAt || !user.mfaSecretEnc) throw new MfaError("Primero genera el código QR.");
  const step = verifyTotp(decrypt(user.mfaSecretEnc), code, null);
  if (step === null) throw new MfaError("El código no es correcto. Revisa la hora de tu celular e inténtalo de nuevo.");
  const codes = Array.from({ length: 8 }, () => randomBytes(5).toString("hex").toUpperCase().replace(/(.{5})/, "$1-"));
  await db.$transaction([
    db.mfaRecoveryCode.deleteMany({ where: { userId } }),
    db.mfaRecoveryCode.createMany({ data: codes.map((c) => ({ userId, codeHash: sha256(c) })) }),
    db.user.update({ where: { id: userId }, data: { mfaEnabledAt: new Date(), mfaLastStep: step } }),
  ]);
  await audit({ action: "MFA_ENABLED", actorUserId: userId, entityType: "user", entityId: userId });
  return codes;
}

/** Verifica un código de la aplicación o uno de recuperación (de un solo uso). */
export async function verifySecondFactor(userId: string, code: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.mfaEnabledAt || !user.mfaSecretEnc) return false;
  const step = verifyTotp(decrypt(user.mfaSecretEnc), code, user.mfaLastStep);
  if (step !== null) {
    // Solo se acepta si nadie usó ese intervalo antes (evita reutilizar el mismo código).
    const res = await db.user.updateMany({
      where: { id: userId, OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: step } }] },
      data: { mfaLastStep: step },
    });
    return res.count === 1;
  }
  const normalized = code.trim().toUpperCase();
  if (!/^[0-9A-F]{5}-[0-9A-F]{5}$/.test(normalized)) return false;
  const used = await db.mfaRecoveryCode.updateMany({
    where: { userId, codeHash: sha256(normalized), usedAt: null },
    data: { usedAt: new Date() },
  });
  if (used.count === 1) await audit({ action: "MFA_RECOVERY_CODE_USED", actorUserId: userId, entityType: "user", entityId: userId });
  return used.count === 1;
}

export async function disableMfa(userId: string, password: string, code: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(password, user.passwordHash))) throw new MfaError("La contraseña no es correcta.");
  if (!(await verifySecondFactor(userId, code))) throw new MfaError("El código no es correcto.");
  await db.$transaction([
    db.mfaRecoveryCode.deleteMany({ where: { userId } }),
    db.user.update({ where: { id: userId }, data: { mfaEnabledAt: null, mfaSecretEnc: null, mfaLastStep: null } }),
  ]);
  await audit({ action: "MFA_DISABLED", actorUserId: userId, entityType: "user", entityId: userId });
}

/** Crea el paso intermedio del ingreso para quien tiene la verificación activa. */
export async function createLoginChallenge(userId: string, now = new Date()) {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);
  await db.loginChallenge.deleteMany({ where: { userId } });
  await db.loginChallenge.create({ data: { tokenHash: sha256(token), userId, expiresAt } });
  return { token, expiresAt };
}

export type ChallengeResult = { ok: true; token: string; expiresAt: Date } | { ok: false; reason: "expired" | "invalid" | "locked" };

export async function completeLoginChallenge(challengeToken: string | undefined, code: string, ip: string | null, now = new Date()): Promise<ChallengeResult> {
  if (!challengeToken) return { ok: false, reason: "expired" };
  const ch = await db.loginChallenge.findUnique({ where: { tokenHash: sha256(challengeToken) }, include: { user: true } });
  if (!ch || ch.expiresAt <= now || !ch.user.active) return { ok: false, reason: "expired" };
  if (ch.attempts >= MAX_CHALLENGE_ATTEMPTS) return { ok: false, reason: "locked" };
  await db.loginChallenge.update({ where: { id: ch.id }, data: { attempts: { increment: 1 } } });
  if (!(await verifySecondFactor(ch.userId, code))) {
    await audit({ action: "MFA_FAILED", actorUserId: ch.userId, entityType: "user", entityId: ch.userId, ip });
    return { ok: false, reason: ch.attempts + 1 >= MAX_CHALLENGE_ATTEMPTS ? "locked" : "invalid" };
  }
  await db.loginChallenge.delete({ where: { id: ch.id } });
  const session = await createSession(ch.userId, now);
  await db.user.update({ where: { id: ch.userId }, data: { lastLoginAt: now } });
  await audit({ action: "LOGIN_OK", actorUserId: ch.userId, entityType: "user", entityId: ch.userId, ip, metadata: { mfa: true } });
  return { ok: true, ...session };
}
