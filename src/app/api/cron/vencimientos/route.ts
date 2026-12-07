import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runExpiryAlerts } from "@/server/notifications";

/**
 * Tarea diaria (Vercel Cron). Vercel envía «Authorization: Bearer <CRON_SECRET>».
 * Sin CRON_SECRET configurado, la ruta no hace nada.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok = !!secret && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new NextResponse("No autorizado", { status: 401 });
  const result = await runExpiryAlerts();
  return NextResponse.json(result);
}
