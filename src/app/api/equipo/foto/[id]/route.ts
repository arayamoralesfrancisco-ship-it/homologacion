import { cookies } from "next/headers";
import { SESSION_COOKIE, validateSession } from "@/server/auth/session";
import { readProfessionalPhoto } from "@/server/professional";

// Foto del prevencionista: la ve cualquier persona con sesión iniciada.
export async function GET(_req: Request, { params }: RouteContext<"/api/equipo/foto/[id]">) {
  if (!(await validateSession((await cookies()).get(SESSION_COOKIE)?.value))) return new Response("No autorizado", { status: 401 });
  const photo = await readProfessionalPhoto((await params).id);
  if (!photo) return new Response("No encontrado", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: { "Content-Type": photo.mime, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
