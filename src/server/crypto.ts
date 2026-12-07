import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Cifrado de datos sensibles en la base (por ejemplo, secretos de verificación en dos pasos).
 * Clave: APP_ENCRYPTION_KEY = 32 bytes en base64 (generar con `openssl rand -base64 32`).
 * En producción es obligatoria; en desarrollo y pruebas se usa una clave fija solo local.
 */
function key() {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (raw) {
    const k = Buffer.from(raw, "base64");
    if (k.length !== 32) throw new Error("APP_ENCRYPTION_KEY debe tener 32 bytes en base64.");
    return k;
  }
  if (process.env.NODE_ENV === "production" || process.env.VERCEL) throw new Error("Falta APP_ENCRYPTION_KEY.");
  return createHash("sha256").update("clave-solo-para-desarrollo-local").digest();
}

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), data.toString("base64")].join(".");
}

export function decrypt(payload: string) {
  const [v, iv, tag, data] = payload.split(".");
  if (v !== "v1") throw new Error("Formato cifrado desconocido");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
