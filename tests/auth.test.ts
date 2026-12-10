import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { login, MAX_FAILED_ATTEMPTS, MAX_FAILED_PER_IP } from "@/server/auth/login";
import { SESSION_TTL_MS, revokeSession, validateSession } from "@/server/auth/session";
import { PASSWORD, buildScenario } from "./fixtures";

beforeEach(async () => {
  await buildScenario();
});

describe("Inicio de sesión", () => {
  it("acepta la contraseña correcta, sin importar mayúsculas ni espacios en el correo", async () => {
    const r = await login("  ADMIN@A.cl ", PASSWORD, null);
    expect(r.ok).toBe(true);
    if (r.ok) expect((await validateSession(r.token))?.email).toBe("admin@a.cl");
  });

  it("rechaza contraseña incorrecta y correo inexistente con el mismo mensaje", async () => {
    expect(await login("admin@a.cl", "mala", null)).toEqual({ ok: false, reason: "invalid" });
    expect(await login("noexiste@a.cl", "mala", null)).toEqual({ ok: false, reason: "invalid" });
  });

  it("bloquea el correo tras varios intentos fallidos, incluso con la contraseña correcta", async () => {
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) await login("admin@a.cl", "mala", null);
    expect(await login("admin@a.cl", PASSWORD, null)).toEqual({ ok: false, reason: "locked" });
  });

  it("un tercero que falla desde otra conexión no deja afuera al dueño de la cuenta", async () => {
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) await login("admin@a.cl", "mala", "6.6.6.6");
    expect(await login("admin@a.cl", PASSWORD, "6.6.6.6")).toEqual({ ok: false, reason: "locked" });
    expect((await login("admin@a.cl", PASSWORD, "1.2.3.4")).ok).toBe(true);
  });

  it("bloquea una conexión que prueba muchos correos distintos", async () => {
    for (let i = 0; i < MAX_FAILED_PER_IP; i++) await login(`x${i}@a.cl`, "mala", "6.6.6.6");
    expect(await login("admin@a.cl", PASSWORD, "6.6.6.6")).toEqual({ ok: false, reason: "locked" });
  });

  it("rechaza a usuarios desactivados", async () => {
    await db.user.update({ where: { email: "admin@a.cl" }, data: { active: false } });
    expect(await login("admin@a.cl", PASSWORD, null)).toEqual({ ok: false, reason: "invalid" });
  });

  it("nunca guarda la contraseña ni el token en claro", async () => {
    const r = await login("admin@a.cl", PASSWORD, null);
    if (!r.ok) throw new Error("login falló");
    const user = await db.user.findUniqueOrThrow({ where: { email: "admin@a.cl" } });
    expect(user.passwordHash).not.toContain(PASSWORD);
    expect(await db.session.count({ where: { tokenHash: r.token } })).toBe(0);
    const logs = JSON.stringify(await db.auditLog.findMany());
    expect(logs).not.toContain(PASSWORD);
    expect(logs).not.toContain(r.token);
  });
});

describe("Sesiones", () => {
  it("expira después de 8 horas", async () => {
    const r = await login("admin@a.cl", PASSWORD, null);
    if (!r.ok) throw new Error("login falló");
    expect(await validateSession(r.token, new Date(Date.now() + SESSION_TTL_MS + 1000))).toBeNull();
  });

  it("cerrar sesión invalida el token", async () => {
    const r = await login("admin@a.cl", PASSWORD, null);
    if (!r.ok) throw new Error("login falló");
    await revokeSession(r.token);
    expect(await validateSession(r.token)).toBeNull();
  });

  it("un token inventado no sirve", async () => {
    expect(await validateSession("inventado")).toBeNull();
    expect(await validateSession(undefined)).toBeNull();
  });

  it("desactivar al usuario corta sus sesiones abiertas", async () => {
    const r = await login("admin@a.cl", PASSWORD, null);
    if (!r.ok) throw new Error("login falló");
    await db.user.update({ where: { email: "admin@a.cl" }, data: { active: false } });
    expect(await validateSession(r.token)).toBeNull();
  });
});

describe("Integridad en la base de datos", () => {
  it("la auditoría no se puede modificar ni borrar", async () => {
    await login("admin@a.cl", PASSWORD, null);
    const log = await db.auditLog.findFirstOrThrow();
    await expect(db.auditLog.update({ where: { id: log.id }, data: { action: "X" } })).rejects.toThrow();
    await expect(db.auditLog.delete({ where: { id: log.id } })).rejects.toThrow();
  });

  it("un contrato no puede apuntar a organizaciones distintas de las de su vínculo", async () => {
    const s = await buildScenario();
    await expect(
      db.contract.create({
        data: {
          relationshipId: s.rels.relAX.id,
          mandanteId: s.orgs.mandanteB.id,
          contratistaId: s.orgs.contratistaX.id,
          code: "MAL-1",
          title: "Inconsistente",
        },
      }),
    ).rejects.toThrow();
  });

  it("una faena de otra mandante no se puede asociar al contrato", async () => {
    const s = await buildScenario();
    await expect(
      db.contractSite.create({ data: { contractId: s.contracts.contractAX.id, siteId: s.sites.siteB1.id } }),
    ).rejects.toThrow();
  });
});
