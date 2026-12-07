import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "../db";

export const SESSION_COOKIE = "hs_session";
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 horas

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Crea una sesión y devuelve el token en claro (solo va a la cookie; en la base queda su hash). */
export async function createSession(userId: string, now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } });
  return { token, expiresAt };
}

/** Devuelve el usuario dueño de un token vigente, o null. */
export async function validateSession(token: string | undefined, now = new Date()) {
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true, active: true, isPlatformAdmin: true, mfaEnabledAt: true } } },
  });
  if (!session) return null;
  if (session.expiresAt <= now || !session.user.active) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session.user;
}

export async function revokeSession(token: string | undefined) {
  if (!token) return;
  await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}
