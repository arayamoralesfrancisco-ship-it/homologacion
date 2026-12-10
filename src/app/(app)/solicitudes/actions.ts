"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/company";
import { clientReply, submitRequest } from "@/server/service";
import { parseTri } from "@/components/fields";
import { parseMutual } from "@/lib/mutual";
import { parseMotivos } from "@/lib/motivos";
import type { FormState } from "@/components/action-form";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function submitRequestAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ctx } = await requireAccess();
  const dot = text(fd, "dotacion");
  const dotacion = dot === "" ? null : Number.parseInt(dot, 10);
  if (dotacion !== null && (!Number.isFinite(dotacion) || dotacion < 0 || dotacion > 1_000_000))
    return { error: "El número de trabajadores debe ser un número." };
  let id: string;
  try {
    id = await submitRequest(ctx, {
      organizationId: text(fd, "organizationId"),
      need: text(fd, "need"),
      answers: {
        faena: text(fd, "faena"),
        ubicacion: text(fd, "ubicacion"),
        contratante: text(fd, "contratante"),
        inicio: text(fd, "inicio"),
        trabajadores: text(fd, "trabajadores"),
        tareasCriticas: text(fd, "tareasCriticas"),
        comentarios: text(fd, "comentarios"),
        motivos: parseMotivos(fd.getAll("motivos")),
      },
      // Solo los datos que se preguntan aquí; el resto del perfil de la empresa no se toca.
      profile: {
        economicActivity: text(fd, "economicActivity") || null,
        dotacion,
        mutual: parseMutual(fd.get("mutual")),
        tieneTrabajadores: dotacion === null ? null : dotacion > 0,
        tieneTrabajadoresDependientes: parseTri(fd.get("dependientes")),
        entregaEpp: parseTri(fd.get("epp")),
        usaSustanciasQuimicas: parseTri(fd.get("quimicos")),
        tieneExposiciones: parseTri(fd.get("exposiciones")),
        cargosRequierenLicencias: parseTri(fd.get("licencias")),
        tareasConProcedimiento: parseTri(fd.get("procedimientos")),
      },
    });
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    if (e instanceof AccessDenied) return { error: "Solo el administrador de tu empresa puede enviar solicitudes." };
    throw e;
  }
  redirect(`/solicitudes/${id}?enviada=1`);
}

export async function replyAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    await clientReply(ctx, text(fd, "requestId"), text(fd, "text"));
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied) return { error: e.message || "No autorizado." };
    throw e;
  }
  revalidatePath("/solicitudes");
  return { ok: "Respuesta enviada. Nuestro equipo ya fue avisado." };
}
