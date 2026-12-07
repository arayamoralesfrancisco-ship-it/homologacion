import { NextResponse } from "next/server";
import { handleProviderNotification } from "@/server/billing";

/**
 * Notificaciones del proveedor de pagos (MODO DEMO: firma HMAC en «x-demo-signature»).
 * Con un proveedor real, aquí se verifica su firma y se consulta la transacción en su API
 * antes de dar por pagado un cobro.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 20_000) return new NextResponse("Demasiado grande", { status: 413 });
  const r = await handleProviderNotification(raw, req.headers.get("x-demo-signature"));
  return NextResponse.json({ result: r.result }, { status: r.status });
}
