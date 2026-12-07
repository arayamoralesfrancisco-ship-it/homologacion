import { NextResponse } from "next/server";
import { getCurrentUser } from "@/server/auth/current";
import { AccessDenied, getAccessContext } from "@/server/access";
import { exportWorkerData } from "@/server/workers";

/** Descarga, en JSON, todos los datos guardados sobre un trabajador (solicitud de acceso de la persona). */
export async function GET(_: Request, { params }: RouteContext<"/api/trabajadores/[id]/datos">) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });
  const { id } = await params;
  try {
    const data = await exportWorkerData(await getAccessContext(user.id), id);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="datos-trabajador-${id.slice(0, 8)}.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof AccessDenied) return new NextResponse("No encontrado", { status: 404 });
    throw e;
  }
}
