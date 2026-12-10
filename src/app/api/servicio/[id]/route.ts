import { cookies, headers } from "next/headers";
import { SESSION_COOKIE, validateSession } from "@/server/auth/session";
import { getAccessContext } from "@/server/access";
import { readDelivered } from "@/server/service";

// Descarga de un documento entregado por el equipo: valida sesión, permisos y huella en cada solicitud.
export async function GET(_req: Request, { params }: RouteContext<"/api/servicio/[id]">) {
  const { id } = await params;
  const user = await validateSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("No autorizado", { status: 401 });
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const file = await readDelivered(await getAccessContext(user.id), id, ip);
  if (!file) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
