import "server-only";
import { db } from "./db";
import { audit } from "./audit";
import { hashPassword, passwordProblem } from "./auth/password";
import { normalizeEmail } from "./auth/login";
import { ValidationError } from "./workers";
import { normalizeRut } from "@/lib/rut";
import { notifyTeam } from "./notifications";

export const CLIENT_TYPES = ["mandante", "contratista", "subcontratista"] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

export const MAX_REGISTRATIONS_PER_IP_HOUR = 5;

export type RegistrationInput = {
  type: ClientType;
  name: string;
  email: string;
  password: string;
  legalName: string;
  rut: string;
};

/**
 * Registro abierto: crea la empresa, la persona y la deja como administradora de su empresa.
 * La subcontratista opera como contratista (isSubcontractor marca la diferencia visible).
 */
export async function registerAccount(input: RegistrationInput, ip: string | null, now = new Date()) {
  if (!CLIENT_TYPES.includes(input.type)) throw new ValidationError("Elige si eres mandante, contratista o subcontratista.");
  const name = input.name.trim();
  const legalName = input.legalName.trim();
  const email = normalizeEmail(input.email);
  if (name.length < 3) throw new ValidationError("Escribe tu nombre y apellido.");
  if (legalName.length < 3) throw new ValidationError("Escribe el nombre de tu empresa.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new ValidationError("Revisa tu correo.");
  const rut = normalizeRut(input.rut);
  if (!rut) throw new ValidationError("El RUT de la empresa no es válido. Revisa el número y el dígito verificador.");
  const problem = passwordProblem(input.password, email);
  if (problem) throw new ValidationError(problem);

  // Freno contra registros masivos desde una misma conexión.
  if (ip) {
    const recent = await db.auditLog.count({
      where: { action: "ACCOUNT_REGISTERED", ip, createdAt: { gt: new Date(now.getTime() - 3600_000) } },
    });
    if (recent >= MAX_REGISTRATIONS_PER_IP_HOUR) throw new ValidationError("Se crearon demasiadas cuentas desde esta conexión. Inténtalo en una hora.");
  }
  if (await db.user.findUnique({ where: { email }, select: { id: true } }))
    throw new ValidationError("Ya existe una cuenta con ese correo. Inicia sesión.");
  if (await db.organization.findUnique({ where: { rut }, select: { id: true } }))
    throw new ValidationError("Esa empresa ya está registrada. Pide a su administrador que te invite.");

  const passwordHash = await hashPassword(input.password);
  const { user, org } = await db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { kind: input.type === "mandante" ? "MANDANTE" : "CONTRATISTA", isSubcontractor: input.type === "subcontratista", legalName, rut },
    });
    const user = await tx.user.create({ data: { email, name, passwordHash, passwordChangedAt: now } });
    await tx.membership.create({ data: { userId: user.id, organizationId: org.id, role: "ORG_ADMIN" } });
    return { user, org };
  });
  await audit({
    action: "ACCOUNT_REGISTERED",
    actorUserId: user.id,
    organizationId: org.id,
    entityType: "organization",
    entityId: org.id,
    metadata: { type: input.type },
    ip,
  });
  await notifyTeam({
    organizationId: org.id,
    kind: "EQUIPO",
    title: `Cliente nuevo: ${legalName}`,
    body: `Se registró como ${input.type}.`,
    href: "/equipo",
  });
  return { userId: user.id, organizationId: org.id };
}
