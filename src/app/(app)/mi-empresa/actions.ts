"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { saveCompanyProfile } from "@/server/workers";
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
