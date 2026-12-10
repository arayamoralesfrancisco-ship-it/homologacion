import "server-only";
import * as webpush from "web-push";
import { db } from "./db";

/**
 * Notificaciones emergentes (Web Push) en el celular o computador, aunque la app esté cerrada.
 * Se activan solo si existen las claves VAPID (generar con `npx web-push generate-vapid-keys`).
 * Sin claves, la app funciona igual y los avisos quedan solo en la campanita.
 */
export function pushPublicKey() {
  return process.env.VAPID_PUBLIC_KEY || null;
}

function configured() {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:soporte@example.com", pub, priv);
  return true;
}

export async function savePushSubscription(userId: string, sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  // Solo servicios de notificación reales por HTTPS (evita guardar destinos arbitrarios).
  if (!/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 1000) throw new Error("Suscripción inválida");
  await db.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: { userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    update: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
  });
}

/** Envía a todos los dispositivos de esas personas. Nunca falla hacia quien la llama. */
export async function sendPush(userIds: string[], payload: { title: string; body?: string | null; href?: string | null }) {
  if (!userIds.length || !configured()) return;
  const subs = await db.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  const data = JSON.stringify({ title: payload.title, body: payload.body ?? "", href: payload.href ?? "/avisos" });
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, data, { TTL: 24 * 3600 });
      } catch (e) {
        // 404/410: el dispositivo ya no acepta avisos; se borra la suscripción.
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.pushSubscription.deleteMany({ where: { id: s.id } });
        else console.error("Fallo al enviar notificación emergente", code);
      }
    }),
  );
}
