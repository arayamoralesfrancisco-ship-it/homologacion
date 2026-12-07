"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import {
  createMandanteRequirement,
  retireMandanteRequirement,
} from "@/server/catalog/service";
import type { FormState } from "@/components/action-form";

const LEVELS = ["EMPRESA", "TRABAJADOR", "ASIGNACION"] as const;
const opt = (fd: FormData, k: string, max: number) =>
  String(fd.get(k) ?? "")
    .trim()
    .slice(0, max) || undefined;

export async function createRequirementAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  const code = String(fd.get("code") ?? "")
    .trim()
    .toUpperCase();
  const text = String(fd.get("text") ?? "").trim();
  const level = String(fd.get("level"));
  if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(code))
    return {
      error:
        "El código debe tener entre 2 y 20 letras, números o guiones (por ejemplo, INT-01).",
    };
  if (/^(CI|DL)-/.test(code))
    return {
      error:
        "Los códigos que empiezan con CI- o DL- son del catálogo base. Usa otro.",
    };
  if (text.length < 5 || text.length > 1000)
    return { error: "Escribe qué se exige (entre 5 y 1.000 caracteres)." };
  if (!LEVELS.includes(level as (typeof LEVELS)[number]))
    return { error: "Elige a quién se le exige." };
  try {
    await createMandanteRequirement(ctx, {
      mandanteId: String(fd.get("mandanteId")),
      code,
      level: level as (typeof LEVELS)[number],
      text,
      expectedEvidence: opt(fd, "expectedEvidence", 500),
      reference: opt(fd, "reference", 300),
      contractId: opt(fd, "contractId", 36),
      siteId: opt(fd, "siteId", 36),
    });
  } catch (e) {
    if (e instanceof AccessDenied)
      return {
        error:
          "Solo el administrador o un evaluador de la mandante puede crear requisitos.",
      };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return { error: `Ya existe un requisito con el código ${code}.` };
    throw e;
  }
  revalidatePath("/requisitos");
  return {
    ok: `Requisito ${code} creado. Se pedirá en los checklists nuevos o recalculados.`,
  };
}

export async function retireRequirementAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  try {
    await retireMandanteRequirement(ctx, String(fd.get("requirementId")));
  } catch (e) {
    if (e instanceof AccessDenied)
      return { error: "No puedes retirar este requisito." };
    throw e;
  }
  revalidatePath("/requisitos");
  return { ok: "Requisito retirado." };
}
