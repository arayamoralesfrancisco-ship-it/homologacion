import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { createMandanteRequirement } from "@/server/catalog/service";
import {
  createAssignment, createWorker, decideApplicability, ensureCompanyBook, getAssignment, getChecklist,
  getWorker, listWorkers, saveCompanyProfile, ValidationError,
} from "@/server/workers";
import { normalizeRut } from "@/lib/rut";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);

beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(readFileSync("docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx"), "c.xlsx");
});

async function workerX(rut = "12.345.678-5") {
  return createWorker(await ctx(s.users.adminX.id), {
    employerId: s.orgs.contratistaX.id, rut, firstName: "Juan", lastName: "Pérez", position: "Soldador", link: "CONTRATO_TRABAJO",
  });
}

describe("RUT", () => {
  it("valida el dígito verificador y normaliza", () => {
    expect(normalizeRut("12.345.678-5")).toBe("12345678-5");
    expect(normalizeRut("12345678-4")).toBeNull();
    expect(normalizeRut("abc")).toBeNull();
  });
});

describe("Trabajadores", () => {
  it("la contratista registra trabajadores; RUT inválido o repetido se rechaza con mensaje claro", async () => {
    await workerX();
    await expect(workerX()).rejects.toThrow("Ya registraste");
    await expect(workerX("12.345.678-4")).rejects.toBeInstanceOf(ValidationError);
  });

  it("una mandante o una contratista ajena no pueden registrar trabajadores de X", async () => {
    const input = { employerId: s.orgs.contratistaX.id, rut: "11111111-1", firstName: "a", lastName: "b", position: "c", link: "OTRO" as const };
    await expect(createWorker(await ctx(s.users.adminA.id), input)).rejects.toBeInstanceOf(AccessDenied);
    await expect(createWorker(await ctx(s.users.adminY.id), input)).rejects.toBeInstanceOf(AccessDenied);
  });

  it("la mandante solo ve trabajadores asignados a SUS contratos", async () => {
    const w = await workerX();
    const w2 = await workerX("11.111.111-1");
    await createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractAX.id });
    await createAssignment(await ctx(s.users.adminX.id), { workerId: w2.id, contractId: s.contracts.contractBX.id });

    const vistosA = await listWorkers(await ctx(s.users.adminA.id));
    expect(vistosA.map((x) => x.rut)).toEqual(["12345678-5"]);
    expect(vistosA[0].assignments.map((a) => a.contract.code)).toEqual(["AX-1"]);
    expect(await getWorker(await ctx(s.users.adminA.id), w2.id)).toBeNull();
    expect(await listWorkers(await ctx(s.users.adminY.id))).toEqual([]);
    expect((await listWorkers(await ctx(s.users.adminX.id))).length).toBe(2);
  });

  it("si el trabajador está en contratos de A y B, A no ve la asignación de B", async () => {
    const w = await workerX();
    await createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractAX.id });
    const enB = await createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractBX.id });
    const visto = await getWorker(await ctx(s.users.adminA.id), w.id);
    expect(visto!.assignments.map((a) => a.contract.code)).toEqual(["AX-1"]);
    expect(await getAssignment(await ctx(s.users.adminA.id), enB.id)).toBeNull();
  });
});

describe("Asignaciones y checklist de ingreso", () => {
  it("no se puede asignar a un contrato de otra contratista ni a una faena ajena", async () => {
    const w = await workerX();
    await expect(createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractAY.id })).rejects.toBeInstanceOf(AccessDenied);
    await expect(
      createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractAX.id, siteId: s.sites.siteB1.id }),
    ).rejects.toBeInstanceOf(AccessDenied);
    // La base también lo impide.
    await expect(db.workerAssignment.create({ data: { workerId: w.id, contractId: s.contracts.contractAY.id } })).rejects.toThrow();
  });

  it("al asignar se genera el checklist con la versión de plantilla, y cada asignación es independiente", async () => {
    const w = await workerX();
    await createMandanteRequirement(await ctx(s.users.adminA.id), { mandanteId: s.orgs.mandanteA.id, code: "A-01", level: "ASIGNACION", text: "Regla propia de A" });
    const a1 = await createAssignment(await ctx(s.users.adminX.id), {
      workerId: w.id, contractId: s.contracts.contractAX.id, siteId: s.sites.siteA1.id, requiereEpp: true, tareasCriticas: [],
    });
    const a2 = await createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractBX.id });
    const c1 = await getChecklist(await ctx(s.users.adminX.id), (await getAssignment(await ctx(s.users.adminX.id), a1.id))!.checklistId!);
    const c2 = await getChecklist(await ctx(s.users.adminX.id), (await getAssignment(await ctx(s.users.adminX.id), a2.id))!.checklistId!);
    const by = (c: typeof c1) => Object.fromEntries(c!.items.map((i) => [i.requirementVersion.requirement.code, i.applicability]));
    expect(c1!.templateVersion.version).toBe(1);
    expect(by(c1)["CI-13"]).toBe("APLICA");
    expect(by(c1)["CI-22"]).toBe("NO_APLICA");
    expect(by(c1)["CI-18"]).toBe("APLICA");
    expect(by(c1)["A-01"]).toBe("APLICA");
    // En B no hay regla de A, y lo no informado queda en revisión.
    expect(by(c2)["A-01"]).toBeUndefined();
    expect(by(c2)["CI-13"]).toBe("REVISION");
    expect(by(c2)["CI-22"]).toBe("REVISION");
  });

  it("la mandante B no puede ver el checklist de la asignación en A", async () => {
    const w = await workerX();
    const a1 = await createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractAX.id });
    const id = (await getAssignment(await ctx(s.users.adminX.id), a1.id))!.checklistId!;
    expect(await getChecklist(await ctx(s.users.adminB.id), id)).toBeNull();
    expect(await getChecklist(await ctx(s.users.adminA.id), id)).not.toBeNull();
  });
});

describe("«No aplica» manual", () => {
  it("exige motivo, guarda autor y fecha, y conserva el historial", async () => {
    const w = await workerX();
    const a = await createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractAX.id });
    const cl = await getChecklist(await ctx(s.users.adminX.id), (await getAssignment(await ctx(s.users.adminX.id), a.id))!.checklistId!);
    const item = cl!.items.find((i) => i.requirementVersion.requirement.code === "CI-19")!;
    await expect(decideApplicability(await ctx(s.users.adminX.id), item.id, "NO_APLICA", "corto")).rejects.toBeInstanceOf(ValidationError);
    await decideApplicability(await ctx(s.users.evaluadorA.id), item.id, "NO_APLICA", "El cargo no opera equipos ni vehículos en este contrato");
    await decideApplicability(await ctx(s.users.adminX.id), item.id, null, "Se vuelve al resultado automático tras cambio de cargo");
    const hist = await db.applicabilityDecision.findMany({ where: { itemId: item.id }, orderBy: { createdAt: "asc" } });
    expect(hist.map((h) => [h.outcome, h.decidedById])).toEqual([
      ["NO_APLICA", s.users.evaluadorA.id],
      [null, s.users.adminX.id],
    ]);
    await expect(db.applicabilityDecision.delete({ where: { id: hist[0].id } })).rejects.toThrow();
  });

  it("la mandante B y la contratista Y no pueden decidir sobre una asignación en A", async () => {
    const w = await workerX();
    const a = await createAssignment(await ctx(s.users.adminX.id), { workerId: w.id, contractId: s.contracts.contractAX.id });
    const cl = await getChecklist(await ctx(s.users.adminX.id), (await getAssignment(await ctx(s.users.adminX.id), a.id))!.checklistId!);
    const id = cl!.items[0].id;
    await expect(decideApplicability(await ctx(s.users.adminB.id), id, "NO_APLICA", "motivo suficientemente largo")).rejects.toBeInstanceOf(AccessDenied);
    await expect(decideApplicability(await ctx(s.users.adminY.id), id, "NO_APLICA", "motivo suficientemente largo")).rejects.toBeInstanceOf(AccessDenied);
  });
});

describe("Perfil de empresa y libro de documentos", () => {
  it("al completar el perfil se recalculan el libro y los checklists, sin perder decisiones manuales", async () => {
    const cx = await ctx(s.users.adminX.id);
    const bookId = await ensureCompanyBook(cx, s.orgs.contratistaX.id);
    let book = await getChecklist(cx, bookId);
    const code = (c: typeof book, k: string) => c!.items.find((i) => i.requirementVersion.requirement.code === k)!;
    expect(code(book, "DL-10").applicability).toBe("REVISION");
    expect(code(book, "DL-28").applicability).toBe("APLICA"); // tiene vínculos con mandantes
    await decideApplicability(cx, code(book, "DL-29").id, "NO_APLICA", "La empresa no usa sustancias químicas en ninguna faena");

    await saveCompanyProfile(cx, s.orgs.contratistaX.id, { dotacion: 40, entregaEpp: true, usaSustanciasQuimicas: true, agentesRiesgo: [], agentesRiesgoDeclarados: true });
    book = await getChecklist(cx, bookId);
    expect(code(book, "DL-10").applicability).toBe("APLICA");
    expect(code(book, "DL-27").applicability).toBe("NO_APLICA");
    // La decisión manual prevalece sobre el nuevo cálculo, y el cálculo queda visible.
    expect(code(book, "DL-29").applicability).toBe("NO_APLICA");
    expect(code(book, "DL-29").computedApplicability).toBe("APLICA");
  });

  it("solo el administrador edita el perfil, y nadie ve el libro de otra empresa", async () => {
    await expect(saveCompanyProfile(await ctx(s.users.adminA.id), s.orgs.contratistaX.id, { dotacion: 1 })).rejects.toBeInstanceOf(AccessDenied);
    const bookId = await ensureCompanyBook(await ctx(s.users.adminX.id), s.orgs.contratistaX.id);
    expect(await getChecklist(await ctx(s.users.adminY.id), bookId)).toBeNull();
    await expect(ensureCompanyBook(await ctx(s.users.adminY.id), s.orgs.contratistaX.id)).rejects.toBeInstanceOf(AccessDenied);
  });
});
