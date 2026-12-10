import { cookies, headers } from "next/headers";
import { SESSION_COOKIE, validateSession } from "@/server/auth/session";
import { AccessDenied, getAccessContext } from "@/server/access";
import { readSignedFile } from "@/server/service";

// El equipo revisa un documento firmado adjunto (entregado o no).
export async function GET(_req: Request, { params }: RouteContext<"/api/equipo/firmado/[id]">) {
  const user = await validateSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("No autorizado", { status: 401 });
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const file = await readSignedFile(await getAccessContext(user.id), (await params).id, ip).catch((e) => {
    if (e instanceof AccessDenied) return null;
    throw e;
  });
  if (!file) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `attachment; filename="${file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
