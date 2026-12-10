import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "./db";
import { audit } from "./audit";
import { AccessDenied, type AccessContext } from "./access";
import { ValidationError } from "./workers";
import { getStorage } from "./storage";
import { MAX_FILE_BYTES } from "./evidence";

/**
 * Perfil público del prevencionista: nombre, registro SEREMI y foto.
 * El cliente lo ve en sus solicitudes y documentos, para saber quién firma.
 */

export type Professional = { id: string; name: string; registry: string | null; photoUrl: string | null };

/** El prevencionista activo del equipo (hoy hay uno). */
export async function getProfessional(): Promise<Professional | null> {
  const u = await db.user.findFirst({
    where: { active: true, professionalRole: "PREVENCIONISTA" },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, professionalRegistry: true, photoKey: true },
  });
  // ?v= cambia con cada foto nueva, para que el navegador no muestre la anterior.
  return u && { id: u.id, name: u.name, registry: u.professionalRegistry, photoUrl: u.photoKey ? `/api/equipo/foto/${u.id}?v=${u.photoKey.slice(-12, -4)}` : null };
}

/** Quién firmó cada documento entregado: nombre y registro SEREMI. */
export async function signersById(ids: (string | null)[]) {
  const users = await db.user.findMany({ where: { id: { in: ids.filter((x): x is string => !!x) } }, select: { id: true, name: true, professionalRegistry: true } });
  return new Map(users.map((u) => [u.id, u]));
}

const IMAGE_TYPES = [
  { ext: "jpg", mime: "image/jpeg", is: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", mime: "image/png", is: (b: Buffer) => b.subarray(0, 4).toString("hex") === "89504e47" },
  { ext: "webp", mime: "image/webp", is: (b: Buffer) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
];

export function detectImage(data: Buffer) {
  return IMAGE_TYPES.find((t) => t.is(data)) ?? null;
}

export async function saveProfessionalProfile(ctx: AccessContext, input: { registry: string; photo: File | null }) {
  const me = await db.user.findUnique({ where: { id: ctx.userId }, select: { professionalRole: true, active: true } });
  if (!me?.active || !me.professionalRole) throw new AccessDenied();
  const registry = input.registry.trim().slice(0, 40) || null;
  let photoKey: string | undefined;
  if (input.photo && input.photo.size > 0) {
    if (input.photo.size > MAX_FILE_BYTES) throw new ValidationError("La foto pesa más de 4 MB.");
    const data = Buffer.from(await input.photo.arrayBuffer());
    const type = detectImage(data);
    if (!type) throw new ValidationError("La foto debe ser JPG, PNG o WEBP.");
    photoKey = `equipo/${ctx.userId}/${randomUUID()}.${type.ext}`;
    await getStorage().put(photoKey, data, type.mime);
  }
  await db.user.update({ where: { id: ctx.userId }, data: { professionalRegistry: registry, ...(photoKey ? { photoKey } : {}) } });
  await audit({ action: "PROFESSIONAL_PROFILE_UPDATED", actorUserId: ctx.userId, entityType: "user", entityId: ctx.userId, metadata: { registry, photo: !!photoKey } });
}

/** Foto de un profesional del equipo (cualquier usuario con sesión puede verla). */
export async function readProfessionalPhoto(userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const u = await db.user.findUnique({ where: { id: userId }, select: { photoKey: true, professionalRole: true, active: true } });
  if (!u?.active || !u.professionalRole || !u.photoKey) return null;
  const data = await getStorage().get(u.photoKey);
  const type = detectImage(data);
  return type && { data, mime: type.mime };
}
