import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { getIntake, getIntakeForPlatform, listIntakes, parseIntake, saveIntake } from "@/server/intake";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
beforeEach(async () => {
  s = await buildScenario();
});

function form(v: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, val] of Object.entries(v)) for (const x of [val].flat()) fd.append(k, x);
  return fd;
}
const complete = {
  razonSocial: "Contratista X SpA", rut: "76.123.456-0", representante: "Ana Soto",
  trabajadoresActuales: "12", cargo_0: "Soldador", funciones_0: "Soldadura en terreno", cantidad_0: "4",
  rubro: "Montaje industrial", centroDireccion_0: "Faena Norte", centroComuna_0: "Calama", centroTipo_0: "PROXIMO",
  organismo: "ACHS", doc_RIOHS: "SI", doc_IPER: "NO", riesgos: ["ALTURA", "RUIDO", "inventado"], solicitudes: ["CARPETA"], fechaInicio: "2027-01-15",
};

describe("Levantamiento de información", () => {
  it("valida lo mínimo al enviar, pero deja guardar un borrador incompleto", () => {
    expect(() => parseIntake(form({ razonSocial: "X" }), true)).toThrow(/Para enviar falta: RUT de la empresa/);
    expect(parseIntake(form({ razonSocial: "X" }), false).empresa.razonSocial).toBe("X");
    expect(() => parseIntake(form({ rut: "12.345.678-0" }), false)).toThrow(/RUT de la empresa no es válido/);
    expect(() => parseIntake(form({ trabajadoresActuales: "1.200" }), false)).toThrow(/números enteros/);
    const a = parseIntake(form(complete), true);
    expect(a.empresa.rut).toBe("76123456-0");
    expect(a.riesgos).toEqual(["ALTURA", "RUIDO"]);
    expect(a.cargos).toEqual([{ cargo: "Soldador", funciones: "Soldadura en terreno", cantidad: 4 }]);
    expect(a.centros[0]).toMatchObject({ tipo: "PROXIMO", comuna: "Calama" });
  });

  it("solo quien escribe por la empresa lo guarda; solo la plataforma ve el de todas", async () => {
    const a = parseIntake(form(complete), true);
    await expect(saveIntake(await ctx(s.users.adminY.id), s.orgs.contratistaX.id, a, true)).rejects.toBeInstanceOf(AccessDenied);
    await expect(saveIntake(await ctx(s.users.evaluadorA.id), s.orgs.mandanteA.id, a, true)).rejects.toBeInstanceOf(AccessDenied);
    await saveIntake(await ctx(s.users.adminX.id), s.orgs.contratistaX.id, a, true);
    const mine = await getIntake(await ctx(s.users.adminX.id), s.orgs.contratistaX.id);
    expect(mine.submittedAt).not.toBeNull();
    expect(mine.answers!.organismo.nombre).toBe("ACHS");
    await expect(getIntake(await ctx(s.users.adminA.id), s.orgs.contratistaX.id)).rejects.toBeInstanceOf(AccessDenied);
    await expect(listIntakes(await ctx(s.users.adminX.id))).rejects.toBeInstanceOf(AccessDenied);
    await db.user.update({ where: { id: s.users.adminA.id }, data: { isPlatformAdmin: true } });
    const pa = await ctx(s.users.adminA.id);
    expect((await listIntakes(pa)).find((o) => o.id === s.orgs.contratistaX.id)!.intake!.submittedAt).not.toBeNull();
    expect((await getIntakeForPlatform(pa, s.orgs.contratistaX.id))!.intake).not.toBeNull();
    expect(await db.auditLog.count({ where: { action: "INTAKE_SUBMITTED" } })).toBe(1);
  });
});
