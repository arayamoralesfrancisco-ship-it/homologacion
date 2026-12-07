import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { ValidationError } from "@/server/workers";
import { base32Encode, currentStep, totp, verifyTotp } from "@/server/auth/totp";
import { decrypt, encrypt } from "@/server/crypto";
import { passwordProblem } from "@/server/auth/password";
import { login } from "@/server/auth/login";
import { completeLoginChallenge, confirmMfaEnrollment, startMfaEnrollment } from "@/server/auth/mfa";
import { createSession, validateSession } from "@/server/auth/session";
import {
  acceptInvitation,
  changePassword,
  changeRole,
  createOrganization,
  createPasswordReset,
  createRelationship,
  inviteMember,
  listAudit,
  removeMember,
  redeemPasswordReset,
} from "@/server/admin";
import { buildScenario, PASSWORD } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
const NEW_PW = "una frase larga y segura 2026";

beforeEach(async () => {
  s = await buildScenario();
});

describe("Códigos de verificación (TOTP)", () => {
  it("coincide con los vectores de prueba del estándar RFC 6238", () => {
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    expect(totp(secret, Math.floor(59 / 30))).toBe("287082");
    expect(totp(secret, Math.floor(1111111109 / 30))).toBe("081804");
    expect(totp(secret, Math.floor(2000000000 / 30))).toBe("279037");
  });

  it("acepta el intervalo adyacente pero nunca reutiliza uno ya usado", () => {
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    const now = 1_700_000_000_000;
    const step = currentStep(now);
    expect(verifyTotp(secret, totp(secret, step), null, now)).toBe(step);
    expect(verifyTotp(secret, totp(secret, step - 1), null, now)).toBe(step - 1);
    expect(verifyTotp(secret, totp(secret, step - 5), null, now)).toBeNull();
    expect(verifyTotp(secret, totp(secret, step), step, now)).toBeNull();
    expect(verifyTotp(secret, "abc", null, now)).toBeNull();
  });
});

describe("Cifrado", () => {
  it("cifra y descifra; un dato alterado se rechaza", () => {
    const c = encrypt("secreto");
    expect(c).not.toContain("secreto");
    expect(decrypt(c)).toBe("secreto");
    const parts = c.split(".");
    parts[3] = Buffer.from("otro dato").toString("base64");
    expect(() => decrypt(parts.join("."))).toThrow();
  });
});

describe("Contraseñas", () => {
  it("exige contraseñas largas y no evidentes", () => {
    expect(passwordProblem("corta")).toMatch(/12/);
    expect(passwordProblem("aaaaaaaaaaaaaa")).toMatch(/distintos/);
    expect(passwordProblem("juan.perez-2026-clave", "juan.perez@x.cl")).toMatch(/correo/);
    expect(passwordProblem("Password12345")).toMatch(/común/);
    expect(passwordProblem(NEW_PW)).toBeNull();
  });

  it("cambiar la contraseña exige la actual y cierra las otras sesiones", async () => {
    const c = await ctx(s.users.adminX.id);
    const other = await createSession(s.users.adminX.id);
    await expect(changePassword(c, "incorrecta", NEW_PW)).rejects.toBeInstanceOf(ValidationError);
    await changePassword(c, PASSWORD, NEW_PW);
    expect(await validateSession(other.token)).toBeNull();
    expect((await login("admin@x.cl", NEW_PW, null)).ok).toBe(true);
  });
});

describe("Verificación en dos pasos", () => {
  async function enroll(userId: string) {
    const { secret } = await startMfaEnrollment(userId);
    const codes = await confirmMfaEnrollment(userId, totp(secret, currentStep()));
    return { secret, codes };
  }

  it("el secreto se guarda cifrado y la activación exige un código válido", async () => {
    const { secret } = await startMfaEnrollment(s.users.adminA.id);
    const u = await db.user.findUniqueOrThrow({ where: { id: s.users.adminA.id } });
    expect(u.mfaSecretEnc).not.toContain(secret);
    await expect(confirmMfaEnrollment(s.users.adminA.id, "000000")).rejects.toThrow("no es correcto");
  });

  it("con la verificación activa, la contraseña sola no da acceso", async () => {
    const { secret } = await enroll(s.users.adminA.id);
    const r = await login("admin@a.cl", PASSWORD, null);
    expect(r.ok).toBe(false);
    if (r.ok || r.reason !== "mfa") throw new Error("se esperaba el paso de verificación");
    expect(await db.session.count({ where: { userId: s.users.adminA.id } })).toBe(0);
    expect((await completeLoginChallenge(r.challengeToken, "123456", null)).ok).toBe(false);
    // El código usado al activar no sirve de nuevo; el del intervalo siguiente sí.
    const ok = await completeLoginChallenge(r.challengeToken, totp(secret, currentStep() + 1), null);
    expect(ok.ok).toBe(true);
    // El desafío se consume.
    expect((await completeLoginChallenge(r.challengeToken, totp(secret, currentStep() + 1), null)).ok).toBe(false);
  });

  it("bloquea tras 5 códigos incorrectos", async () => {
    const { secret } = await enroll(s.users.adminA.id);
    const r = await login("admin@a.cl", PASSWORD, null);
    if (r.ok || r.reason !== "mfa") throw new Error();
    for (let i = 0; i < 5; i++) await completeLoginChallenge(r.challengeToken, "000000", null);
    const last = await completeLoginChallenge(r.challengeToken, totp(secret, currentStep() + 1), null);
    expect(last).toEqual({ ok: false, reason: "locked" });
  });

  it("cada código de recuperación sirve una sola vez", async () => {
    const { codes } = await enroll(s.users.adminA.id);
    const r1 = await login("admin@a.cl", PASSWORD, null);
    if (r1.ok || r1.reason !== "mfa") throw new Error();
    expect((await completeLoginChallenge(r1.challengeToken, codes[0].toLowerCase(), null)).ok).toBe(true);
    const r2 = await login("admin@a.cl", PASSWORD, null);
    if (r2.ok || r2.reason !== "mfa") throw new Error();
    expect((await completeLoginChallenge(r2.challengeToken, codes[0], null)).ok).toBe(false);
  });
});

describe("Invitaciones y miembros", () => {
  it("solo el administrador de la empresa invita, y con roles que corresponden", async () => {
    const input = { organizationId: s.orgs.mandanteA.id, email: "nuevo@a.cl", name: "Nuevo", role: "EVALUADOR" as const };
    await expect(inviteMember(await ctx(s.users.adminB.id), input)).rejects.toBeInstanceOf(AccessDenied);
    await expect(inviteMember(await ctx(s.users.evaluadorA.id), input)).rejects.toBeInstanceOf(AccessDenied);
    await expect(inviteMember(await ctx(s.users.adminA.id), { ...input, role: "ENCARGADO_DOCUMENTAL" })).rejects.toBeInstanceOf(ValidationError);
    const { token } = await inviteMember(await ctx(s.users.adminA.id), input);
    const inv = await db.invitation.findFirstOrThrow();
    expect(inv.tokenHash).not.toBe(token);
  });

  it("aceptar crea la cuenta una sola vez; una cuenta existente debe confirmar su contraseña", async () => {
    const ca = await ctx(s.users.adminA.id);
    const { token } = await inviteMember(ca, { organizationId: s.orgs.mandanteA.id, email: "Nuevo@A.cl", name: "Nuevo", role: "LECTOR" });
    await expect(acceptInvitation(token, { password: "corta" })).rejects.toBeInstanceOf(ValidationError);
    const { userId } = await acceptInvitation(token, { password: NEW_PW });
    expect((await ctx(userId)).memberships.map((m) => m.role)).toEqual(["LECTOR"]);
    await expect(acceptInvitation(token, { password: NEW_PW })).rejects.toThrow("no es válida");

    // admin@x.cl ya tiene cuenta: no basta el enlace.
    const t2 = (await inviteMember(ca, { organizationId: s.orgs.mandanteA.id, email: "admin@x.cl", name: "Equis", role: "LECTOR" })).token;
    await expect(acceptInvitation(t2, { password: "otra contraseña cualquiera" })).rejects.toThrow("no es correcta");
    await acceptInvitation(t2, { password: PASSWORD });
    expect((await ctx(s.users.adminX.id)).memberships.length).toBe(2);
  });

  it("no se puede dejar a una empresa sin administrador ni quitarse a uno mismo", async () => {
    const ca = await ctx(s.users.adminA.id);
    const own = await db.membership.findFirstOrThrow({ where: { userId: s.users.adminA.id } });
    await expect(changeRole(ca, own.id, "LECTOR")).rejects.toThrow("al menos un administrador");
    await expect(removeMember(ca, own.id)).rejects.toThrow("ti mismo");
    const evalM = await db.membership.findFirstOrThrow({ where: { userId: s.users.evaluadorA.id } });
    await expect(changeRole(await ctx(s.users.adminB.id), evalM.id, "ORG_ADMIN")).rejects.toBeInstanceOf(AccessDenied);
    await changeRole(ca, evalM.id, "ORG_ADMIN");
    await changeRole(ca, own.id, "EVALUADOR");
    const log = await db.auditLog.findFirstOrThrow({ where: { action: "MEMBER_ROLE_CHANGED", entityId: own.id } });
    expect(log.metadata).toMatchObject({ before: "ORG_ADMIN", after: "EVALUADOR" });
  });
});

describe("Restablecer contraseña", () => {
  it("un administrador no puede restablecer a alguien que también pertenece a otra empresa", async () => {
    await db.membership.create({ data: { userId: s.users.adminX.id, organizationId: s.orgs.mandanteB.id, role: "LECTOR" } });
    await expect(createPasswordReset(await ctx(s.users.adminB.id), s.users.adminX.id)).rejects.toBeInstanceOf(AccessDenied);
    await expect(createPasswordReset(await ctx(s.users.adminA.id), s.users.adminX.id)).rejects.toBeInstanceOf(AccessDenied);
  });

  it("el enlace sirve una vez y cierra las sesiones", async () => {
    const session = await createSession(s.users.evaluadorA.id);
    const { token } = await createPasswordReset(await ctx(s.users.adminA.id), s.users.evaluadorA.id);
    await redeemPasswordReset(token, NEW_PW);
    expect(await validateSession(session.token)).toBeNull();
    await expect(redeemPasswordReset(token, NEW_PW + "x")).rejects.toBeInstanceOf(ValidationError);
    expect((await login("eval@a.cl", NEW_PW, null)).ok).toBe(true);
  });
});

describe("Plataforma y auditoría", () => {
  it("solo el administrador de la plataforma crea empresas y vínculos", async () => {
    await expect(createOrganization(await ctx(s.users.adminA.id), { kind: "CONTRATISTA", legalName: "Nueva SpA", rut: "76.086.428-5" })).rejects.toBeInstanceOf(AccessDenied);
    await db.user.update({ where: { id: s.users.sinEmpresa.id }, data: { isPlatformAdmin: true } });
    const p = await ctx(s.users.sinEmpresa.id);
    const org = await createOrganization(p, { kind: "CONTRATISTA", legalName: "Nueva SpA", rut: "76.086.428-5" });
    await expect(createOrganization(p, { kind: "CONTRATISTA", legalName: "Otra", rut: "76.086.428-5" })).rejects.toThrow("Ya existe");
    await createRelationship(p, s.orgs.mandanteA.id, org.id);
    await expect(createRelationship(p, org.id, s.orgs.mandanteA.id)).rejects.toBeInstanceOf(ValidationError);
  });

  it("cada administrador ve solo la auditoría de su empresa", async () => {
    await inviteMember(await ctx(s.users.adminA.id), { organizationId: s.orgs.mandanteA.id, email: "n@a.cl", name: "Nuevo", role: "LECTOR" });
    await inviteMember(await ctx(s.users.adminB.id), { organizationId: s.orgs.mandanteB.id, email: "n@b.cl", name: "Nuevo", role: "LECTOR" });
    const a = await listAudit(await ctx(s.users.adminA.id));
    expect(a.rows.every((r) => r.organizationId === s.orgs.mandanteA.id)).toBe(true);
    expect(a.rows.length).toBe(1);
    await expect(listAudit(await ctx(s.users.adminA.id), { organizationId: s.orgs.mandanteB.id })).rejects.toBeInstanceOf(AccessDenied);
    await expect(listAudit(await ctx(s.users.evaluadorA.id))).rejects.toBeInstanceOf(AccessDenied);
  });
});
