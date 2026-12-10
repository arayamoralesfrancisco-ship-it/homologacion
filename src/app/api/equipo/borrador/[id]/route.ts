import { cookies } from "next/headers";
import { SESSION_COOKIE, validateSession } from "@/server/auth/session";
import { AccessDenied, getAccessContext } from "@/server/access";
import { getDocumentForTeam } from "@/server/service";
import { draftDocx } from "@/server/draft-docx";

// Borrador en Word: solo para el equipo (el cliente nunca lo ve).
export async function GET(_req: Request, { params }: RouteContext<"/api/equipo/borrador/[id]">) {
  const user = await validateSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!user) return new Response("No autorizado", { status: 401 });
  const data = await getDocumentForTeam(await getAccessContext(user.id), (await params).id).catch((e) => {
    if (e instanceof AccessDenied) return null;
    throw e;
  });
  if (!data) return new Response("No encontrado", { status: 404 });
  const { doc } = data;
  const current = doc.versions[0];
  const body = await draftDocx(doc.title, current.content);
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${doc.code}-borrador-v${current.version}.docx"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
