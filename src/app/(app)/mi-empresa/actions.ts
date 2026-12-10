"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { saveCompanyProfile, ValidationError } from "@/server/workers";
import { answerInvitation, inviteContratista } from "@/server/relationships";
import { parseTri } from "@/components/fields";
import { parseMutual } from "@/lib/mutual";
import type { FormState } from "@/components/action-form";

const AGENTS = [
  "Ruido",
  "Sílice",
  "Radiación UV",
  "TMERT (trastornos musculoesqueléticos)",
  "Manejo manual de carga",
  "Otros agentes",
];

export async function saveProfileAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const dot = String(fd.get("dotacion") ?? "").trim();
  const dotacion = dot === "" ? null : Number.parseInt(dot, 10);
  if (
    dotacion !== null &&
    (!Number.isFinite(dotacion) || dotacion < 0 || dotacion > 1_000_000)
  ) {
    return { error: "La dotación debe ser un número de trabajadores." };
  }
  const agentes = String(fd.get("agentes") ?? "");
  const email = String(fd.get("contactEmail") ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { error: "El correo de contacto no es válido." };
  try {
    await saveCompanyProfile(ctx, String(fd.get("organizationId")), {
      economicActivity: String(fd.get("economicActivity") ?? "").trim() || null,
      contactName: String(fd.get("contactName") ?? "").trim() || null,
      contactEmail: email || null,
      contactPhone: String(fd.get("contactPhone") ?? "").trim() || null,
      dotacion,
      mutual: parseMutual(fd.get("mutual")),
      tieneTrabajadores: dotacion === null ? null : dotacion > 0,
      tieneTrabajadoresDependientes: parseTri(fd.get("dependientes")),
      entregaEpp: parseTri(fd.get("epp")),
      usaSustanciasQuimicas: parseTri(fd.get("quimicos")),
      tieneExposiciones: parseTri(fd.get("exposiciones")),
      agentesRiesgo:
        agentes === "si"
          ? fd
              .getAll("agentesLista")
              .map(String)
              .filter((a) => AGENTS.includes(a))
          : [],
      agentesRiesgoDeclarados: agentes === "si" || agentes === "no",
      cargosRequierenLicencias: parseTri(fd.get("licencias")),
      tareasConProcedimiento: parseTri(fd.get("procedimientos")),
    });
  } catch (e) {
    if (e instanceof AccessDenied)
      return {
        error: "Solo el administrador de la empresa puede editar estos datos.",
      };
    throw e;
  }
  revalidatePath("/", "layout");
  return { ok: "Datos guardados. Los requisitos se recalcularon." };
}

async function guarded(fn: () => Promise<string>): Promise<FormState> {
  try {
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok };
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied) return { error: e.message };
    throw e;
  }
}

export async function inviteContratistaAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ctx } = await requireAccess();
  return guarded(async () => {
    await inviteContratista(ctx, {
      mandanteId: String(fd.get("mandanteId")),
      rut: String(fd.get("rut") ?? ""),
      message: String(fd.get("message") ?? ""),
    });
    return "Invitación enviada. El vínculo se activará cuando la empresa la acepte.";
  });
}

export async function answerInvitationAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ctx } = await requireAccess();
  const answer = String(fd.get("answer"));
  if (answer !== "ACEPTADA" && answer !== "RECHAZADA" && answer !== "CANCELADA") return { error: "Respuesta no válida." };
  return guarded(async () => {
    await answerInvitation(ctx, String(fd.get("invitationId")), answer);
    return answer === "ACEPTADA" ? "Invitación aceptada. Ya están vinculadas." : answer === "RECHAZADA" ? "Invitación rechazada." : "Invitación cancelada.";
  });
}
