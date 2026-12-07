import { cookies, headers } from "next/headers";
import { SESSION_COOKIE, validateSession } from "@/server/auth/session";
import { getAccessContext } from "@/server/access";
import { readEvidence } from "@/server/evidence";

// Descarga autorizada: valida sesión y permisos en cada solicitud. Sin caché.
export async function GET(_req: Request, { params }: RouteContext<"/api/documentos/[versionId]">) {
  const { versionId } = await params;
  const user = await validateSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("No autorizado", { status: 401 });
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const file = await readEvidence(await getAccessContext(user.id), versionId, ip);
  if (!file) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
