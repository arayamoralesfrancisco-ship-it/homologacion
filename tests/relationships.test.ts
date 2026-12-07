import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { answerInvitation, inviteContratista, listInvitations } from "@/server/relationships";
import { computeDv } from "@/lib/rut";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
const RUT = `76123456-${computeDv("76123456")}`;

beforeEach(async () => {
  s = await buildScenario();
  await db.organization.update({ where: { id: s.orgs.contratistaY.id }, data: { rut: RUT } });
});

describe("Invitaciones de vínculo", () => {
  it("la mandante invita, la contratista acepta y recién ahí existe el vínculo", async () => {
    const cB = await ctx(s.users.adminB.id);
    const inv = await inviteContratista(cB, { mandanteId: s.orgs.mandanteB.id, rut: "76.123.456-" + computeDv("76123456"), message: "Hola" });
    await expect(inviteContratista(cB, { mandanteId: s.orgs.mandanteB.id, rut: RUT })).rejects.toThrow(/esperando respuesta/);
    expect(await db.contractorRelationship.count({ where: { mandanteId: s.orgs.mandanteB.id, contratistaId: s.orgs.contratistaY.id } })).toBe(0);
    const cY = await ctx(s.users.adminY.id);
    expect((await listInvitations(cY)).received.map((i) => i.id)).toEqual([inv.id]);
    expect((await listInvitations(await ctx(s.users.adminX.id))).received).toEqual([]);
    // Otra empresa no puede responder por la invitada, ni la mandante aceptar por ella.
    await expect(answerInvitation(await ctx(s.users.adminX.id), inv.id, "ACEPTADA")).rejects.toBeInstanceOf(AccessDenied);
    await expect(answerInvitation(cB, inv.id, "ACEPTADA")).rejects.toBeInstanceOf(AccessDenied);
    const rel = await answerInvitation(cY, inv.id, "ACEPTADA");
    expect(rel!.status).toBe("ACTIVA");
    await expect(answerInvitation(cY, inv.id, "RECHAZADA")).rejects.toThrow(/ya fue respondida/);
    await expect(inviteContratista(cB, { mandanteId: s.orgs.mandanteB.id, rut: RUT })).rejects.toThrow(/Ya tienes un vínculo/);
    expect(await db.auditLog.count({ where: { action: "RELATIONSHIP_INVITATION_ACEPTADA" } })).toBe(1);
  });

  it("solo el administrador de la mandante invita, y solo a contratistas registradas", async () => {
    await expect(inviteContratista(await ctx(s.users.evaluadorA.id), { mandanteId: s.orgs.mandanteA.id, rut: RUT })).rejects.toBeInstanceOf(AccessDenied);
    await expect(inviteContratista(await ctx(s.users.adminB.id), { mandanteId: s.orgs.mandanteA.id, rut: RUT })).rejects.toBeInstanceOf(AccessDenied);
    const cB = await ctx(s.users.adminB.id);
    await expect(inviteContratista(cB, { mandanteId: s.orgs.mandanteB.id, rut: "12.345.678-0" })).rejects.toThrow(/RUT no es válido/);
    await expect(inviteContratista(cB, { mandanteId: s.orgs.mandanteB.id, rut: `11111111-${computeDv("11111111")}` })).rejects.toThrow(/No hay una empresa/);
  });

  it("rechazar o cancelar no crea vínculo", async () => {
    const cB = await ctx(s.users.adminB.id);
    const a = await inviteContratista(cB, { mandanteId: s.orgs.mandanteB.id, rut: RUT });
    await answerInvitation(await ctx(s.users.adminY.id), a.id, "RECHAZADA");
    const b = await inviteContratista(cB, { mandanteId: s.orgs.mandanteB.id, rut: RUT });
    await expect(answerInvitation(await ctx(s.users.adminY.id), b.id, "CANCELADA")).rejects.toBeInstanceOf(AccessDenied);
    await answerInvitation(cB, b.id, "CANCELADA");
    expect(await db.contractorRelationship.count({ where: { mandanteId: s.orgs.mandanteB.id, contratistaId: s.orgs.contratistaY.id } })).toBe(0);
  });
});
