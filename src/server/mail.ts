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
