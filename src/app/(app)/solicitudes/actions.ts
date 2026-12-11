"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/company";
import { clientReply, submitRequest } from "@/server/service";
import { parseMutual } from "@/lib/mutual";
import { A_MEDIDA } from "@/lib/documentos";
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
      // Cada documento elegido llega como su código, o «AM:nombre» si lo escribió el cliente.
      documents: fd.getAll("doc").map((v) => {
        const s = String(v);
        return s.startsWith(`${A_MEDIDA}:`) ? { code: A_MEDIDA, title: s.slice(A_MEDIDA.length + 1) } : { code: s };
      }),
      answers: {
        faena: text(fd, "faena"),
        contratante: text(fd, "contratante"),
        comentarios: text(fd, "comentarios"),
      },
      // Solo los datos que se preguntan aquí; el resto del perfil de la empresa no se toca.
      profile: {
        economicActivity: text(fd, "economicActivity") || null,
        dotacion,
        mutual: parseMutual(fd.get("mutual")),
        tieneTrabajadores: dotacion === null ? null : dotacion > 0,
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
