import "server-only";
import nodemailer from "nodemailer";

/**
 * Envío de correo por SMTP. Sirve igual para Gmail (smtp.gmail.com + contraseña de aplicación)
 * y para Resend (smtp.resend.com, usuario "resend", clave = API key).
 * Sin SMTP_HOST configurado no envía nada y devuelve false.
 */
export function mailConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export async function sendMail(msg: { to: string; subject: string; text: string; html: string }) {
  if (!mailConfigured()) {
    console.warn("[mail] SMTP sin configurar: no se envió el correo", msg.subject);
    return false;
  }
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({ from: process.env.MAIL_FROM ?? `Homologa Prevención <${process.env.SMTP_USER}>`, ...msg });
  return true;
}

/** URL pública de la app para enlaces en correos. Nunca se toma del encabezado Host (se podría falsificar). */
export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Correo de aviso: el mismo título y texto de la campanita, con un botón a la pantalla. */
export function noticeEmail(n: { title: string; body?: string | null; href?: string | null }) {
  const link = `${appUrl()}${n.href ?? "/avisos"}`;
  return {
    subject: n.title,
    text: `${n.title}\n\n${n.body ?? ""}\n\nAbrir: ${link}\n\nPuedes desactivar este tipo de aviso en Avisos → Preferencias.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f2544">
<h1 style="font-size:22px">${esc(n.title)}</h1>
${n.body ? `<p style="font-size:17px">${esc(n.body)}</p>` : ""}
<p style="text-align:center;margin:32px 0"><a href="${esc(link)}" style="background:#00b871;color:#0f2544;font-weight:bold;font-size:18px;padding:16px 28px;border-radius:14px;text-decoration:none;display:inline-block">VER EN HOMOLOGA PREVENCIÓN</a></p>
<p style="font-size:13px;color:#64748b">Puedes desactivar este tipo de aviso en Avisos → Preferencias.</p>
</div>`,
  };
}
