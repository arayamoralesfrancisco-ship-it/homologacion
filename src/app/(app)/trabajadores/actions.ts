"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import {
  anonymizeWorker,
  createAssignment,
  createWorker,
  ValidationError,
} from "@/server/workers";
import { parseTri } from "@/components/fields";
import type { FormState } from "@/components/action-form";

const workerSchema = z.object({
  employerId: z.string().uuid(),
  rut: z.string().trim().min(3, "Ingresa el RUT."),
  firstName: z.string().trim().min(1, "Ingresa el nombre.").max(80),
  lastName: z.string().trim().min(1, "Ingresa el apellido.").max(80),
  position: z.string().trim().min(2, "Ingresa el cargo.").max(120),
  link: z.enum(["CONTRATO_TRABAJO", "HONORARIOS", "OTRO"]),
});

export async function createWorkerAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const parsed = workerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  let id: string;
  try {
    id = (await createWorker(ctx, parsed.data)).id;
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  redirect(`/trabajadores/${id}/asignar?nuevo=1`);
}

const CRITICAL = [
  "Trabajo en altura",
  "Izaje",
  "Espacio confinado",
  "Otra tarea crítica",
];

export async function createAssignmentAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const [contractId, siteId] = String(fd.get("destino") ?? "").split(":");
  if (!contractId) return { error: "Elige el contrato." };
  const criticas = String(fd.get("criticas") ?? "");
  const marcadas = fd
    .getAll("criticasLista")
    .map(String)
    .filter((x) => CRITICAL.includes(x));
  if (criticas === "si" && marcadas.length === 0)
    return { error: "Marca cuáles tareas críticas realiza." };
  const start = String(fd.get("startDate") ?? "");
  let id: string;
  try {
    id = (
      await createAssignment(ctx, {
        workerId: String(fd.get("workerId")),
        contractId,
        siteId: siteId || null,
        taskDescription: String(fd.get("taskDescription") ?? "").trim() || null,
        startDate: /^\d{4}-\d{2}-\d{2}$/.test(start)
          ? new Date(`${start}T00:00:00Z`)
          : null,
        requiereEpp: parseTri(fd.get("epp")),
        operaEquiposOVehiculos: parseTri(fd.get("equipos")),
        requiereAptitudEspecial: parseTri(fd.get("aptitud")),
        tareasCriticas:
          criticas === "si" ? marcadas : criticas === "no" ? [] : null,
      })
    ).id;
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
  redirect(`/asignaciones/${id}`);
}

export async function anonymizeWorkerAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    await anonymizeWorker(ctx, String(fd.get("workerId")), String(fd.get("reason") ?? ""));
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Datos anonimizados." };
}
