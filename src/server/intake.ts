import "server-only";
import { db } from "./db";
import { AccessDenied, isUuid, type AccessContext } from "./access";
import { requirePlatformAdmin } from "./admin";
import { ValidationError } from "./workers";
import { audit } from "./audit";
import { normalizeRut } from "@/lib/rut";
import {
  CENTER_ROWS,
  DOCS,
  REQUESTS,
  RISKS,
  ROLE_ROWS,
  type DocState,
  type IntakeAnswers,
} from "@/lib/intake";

/**
 * Levantamiento de información de prevención de riesgos.
 * Lo completa quien escribe por la empresa (administrador o encargado documental);
 * la administración de la plataforma lo ve para preparar la documentación.
 */

const WRITE_ROLES = ["ORG_ADMIN", "ENCARGADO_DOCUMENTAL"];

function canWrite(ctx: AccessContext, organizationId: string) {
  return ctx.memberships.some((m) => m.organizationId === organizationId && WRITE_ROLES.includes(m.role));
}

export async function getIntake(ctx: AccessContext, organizationId: string) {
  if (!isUuid(organizationId) || !ctx.memberships.some((m) => m.organizationId === organizationId)) throw new AccessDenied();
  const row = await db.companyIntake.findUnique({ where: { organizationId } });
  return { answers: (row?.answers ?? null) as IntakeAnswers | null, submittedAt: row?.submittedAt ?? null, updatedAt: row?.updatedAt ?? null, canEdit: canWrite(ctx, organizationId) };
}

const text = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
const int = (fd: FormData, k: string) => {
  const v = text(fd, k, 10);
  if (v === "") return null;
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000 || String(n) !== v) throw new ValidationError("Las cantidades deben ser números enteros, sin puntos.");
  return n;
};
const date = (fd: FormData, k: string) => {
  const v = text(fd, k, 10);
  if (v === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new ValidationError("Revisa las fechas.");
  return v;
};
const pick = <T extends string>(fd: FormData, k: string, allowed: readonly T[]) => {
  const v = text(fd, k, 40) as T;
  return allowed.includes(v) ? v : null;
};

/** Lee el formulario. Al enviar, exige lo mínimo para que el prevencionista pueda trabajar. */
export function parseIntake(fd: FormData, submit: boolean): IntakeAnswers {
  const rutRaw = text(fd, "rut", 20);
  const rut = rutRaw ? normalizeRut(rutRaw) : null;
  if (rutRaw && !rut) throw new ValidationError("El RUT de la empresa no es válido. Revisa el número y el dígito verificador.");
  const repRutRaw = text(fd, "representanteRut", 20);
  const representanteRut = repRutRaw ? normalizeRut(repRutRaw) : null;
  if (repRutRaw && !representanteRut) throw new ValidationError("El RUT del representante legal no es válido.");

  const a: IntakeAnswers = {
    empresa: { razonSocial: text(fd, "razonSocial", 200), rut, domicilio: text(fd, "domicilio", 300), representante: text(fd, "representante", 200), representanteRut },
    trabajadores: { actuales: int(fd, "trabajadoresActuales"), proximos: int(fd, "trabajadoresProximos") },
    cargos: Array.from({ length: ROLE_ROWS }, (_, i) => ({ cargo: text(fd, `cargo_${i}`, 120), funciones: text(fd, `funciones_${i}`, 500), cantidad: int(fd, `cantidad_${i}`) })).filter((c) => c.cargo || c.funciones),
    actividad: { rubro: text(fd, "rubro", 200), servicios: text(fd, "servicios", 1000) },
    centros: Array.from({ length: CENTER_ROWS }, (_, i) => ({
      tipo: pick(fd, `centroTipo_${i}`, ["ACTUAL", "PROXIMO"] as const) ?? "ACTUAL",
      direccion: text(fd, `centroDireccion_${i}`, 300),
      comuna: text(fd, `centroComuna_${i}`, 100),
      mandante: text(fd, `centroMandante_${i}`, 200),
    })).filter((c) => c.direccion || c.comuna),
    organismo: { nombre: pick(fd, "organismo", ["ACHS", "MUTUAL", "IST", "ISL", "NO_SABE"] as const), asesoria: pick(fd, "asesoria", ["SI", "NO", "NO_SABE"] as const) },
    documentos: Object.fromEntries(DOCS.map((d) => [d.key, pick(fd, `doc_${d.key}`, ["SI", "EN_PROCESO", "NO"] as const) as DocState | null])),
    documentosOtros: text(fd, "documentosOtros", 500),
    riesgos: fd.getAll("riesgos").map(String).filter((r) => RISKS.some((x) => x.key === r)),
    riesgosOtros: text(fd, "riesgosOtros", 500),
    mandante: {
      trabaja: pick(fd, "trabajaMandante", ["SI", "NO"] as const),
      nombres: text(fd, "mandantes", 500),
      solicitudes: fd.getAll("solicitudes").map(String).filter((r) => REQUESTS.some((x) => x.key === r)),
      detalle: text(fd, "solicitudesDetalle", 1000),
    },
    plazos: { inicio: date(fd, "fechaInicio"), entrega: date(fd, "fechaEntrega") },
    comentarios: text(fd, "comentarios", 1000),
  };

  if (submit) {
    const missing = [
      !a.empresa.razonSocial && "razón social",
      !a.empresa.rut && "RUT de la empresa",
      !a.empresa.representante && "representante legal",
      a.trabajadores.actuales === null && "cantidad de trabajadores",
      a.cargos.length === 0 && "al menos un cargo",
      !a.actividad.rubro && "rubro",
      a.centros.length === 0 && "al menos un lugar de trabajo",
      !a.organismo.nombre && "organismo administrador",
      !a.plazos.inicio && "fecha de inicio de las actividades",
    ].filter(Boolean);
    if (missing.length) throw new ValidationError(`Para enviar falta: ${missing.join(", ")}. Puedes guardar como borrador y seguir después.`);
  }
  return a;
}

export async function saveIntake(ctx: AccessContext, organizationId: string, answers: IntakeAnswers, submit: boolean) {
  if (!isUuid(organizationId) || !canWrite(ctx, organizationId)) throw new AccessDenied();
  const data = { answers: answers as object, updatedById: ctx.userId, ...(submit ? { submittedAt: new Date() } : {}) };
  await db.companyIntake.upsert({ where: { organizationId }, create: { organizationId, ...data }, update: data });
  await audit({ action: submit ? "INTAKE_SUBMITTED" : "INTAKE_SAVED", actorUserId: ctx.userId, organizationId, entityType: "company_intake", entityId: organizationId });
}

/** Para la administración de la plataforma: todas las empresas y el estado de su levantamiento. */
export async function listIntakes(ctx: AccessContext) {
  await requirePlatformAdmin(ctx);
  return db.organization.findMany({
    orderBy: { legalName: "asc" },
    select: { id: true, legalName: true, rut: true, kind: true, intake: { select: { submittedAt: true, updatedAt: true } } },
  });
}

export async function getIntakeForPlatform(ctx: AccessContext, organizationId: string) {
  await requirePlatformAdmin(ctx);
  if (!isUuid(organizationId)) return null;
  return db.organization.findUnique({
    where: { id: organizationId },
    select: { legalName: true, rut: true, kind: true, intake: true },
  });
}
