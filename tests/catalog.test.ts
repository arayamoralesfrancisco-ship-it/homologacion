import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { getAccessContext, AccessDenied } from "@/server/access";
import { importCatalog, ImportError, parseWorkbook } from "@/server/catalog/import";
import { createMandanteRequirement, decideCatalogDraft, evaluateChecklist, listCatalogDrafts, listMandanteRequirements, listMasterCatalog, retireMandanteRequirement } from "@/server/catalog/service";
import { buildScenario } from "./fixtures";

const XLSX = "docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx";
const original = readFileSync(XLSX);

async function modified(edit: (wb: ExcelJS.Workbook) => void) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(original as unknown as ArrayBuffer);
  edit(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

let s: Awaited<ReturnType<typeof buildScenario>>;
beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(original, "checklist.xlsx");
});

describe("Importación fiel del Excel", () => {
  it("importa todas las filas, hojas, fuentes y notas", async () => {
    expect(await db.requirement.count({ where: { code: { startsWith: "CI-" } } })).toBe(23);
    expect(await db.requirement.count({ where: { code: { startsWith: "DL-" } } })).toBe(29);
    expect(await db.requirementSource.count()).toBe(4);
    expect(await db.catalogNote.count()).toBe(4);
    const run = await db.importRun.findFirstOrThrow();
    const sheets = new Set((run.rawRows as { sheet: string }[]).map((r) => r.sheet));
    expect([...sheets].sort()).toEqual(["Checklist ingreso", "Documentos legales", "Notas y fuentes"]);
  });

  it("el texto importado es idéntico al de la celda original y rastreable a hoja y fila", async () => {
    const run = await db.importRun.findFirstOrThrow();
    const raw = run.rawRows as { sheet: string; row: number; cells: Record<string, string> }[];
    const reqs = await db.requirement.findMany({ include: { versions: true } });
    for (const r of reqs) {
      const row = raw.find((x) => x.sheet === r.sourceSheet && x.row === r.sourceRow);
      expect(row, r.code).toBeDefined();
      const col = r.sourceSheet === "Checklist ingreso" ? "C" : "B";
      expect(r.versions[0].originalText).toBe(row!.cells[col]);
      expect(r.versions[0].originalRow).toEqual(row!.cells);
    }
  });

  it("conserva textos concretos del original", async () => {
    const ci2 = (await listMasterCatalog()).find((r) => r.code === "CI-02")!;
    expect(ci2.current.originalText).toBe("Registrar el contrato en el Registro Electrónico Laboral de la DT dentro de 15 días hábiles");
    expect(ci2.sourceRow).toBe(5);
    const dl28 = (await listMasterCatalog()).find((r) => r.code === "DL-28")!;
    expect(dl28.current.legalReference).toBe("Ley 16.744 art. 66 bis; DS 76");
    expect(dl28.current.originalApplicabilityText).toBe("Cuando exista régimen de subcontratación");
  });

  it("guarda las dos listas de estados del original", async () => {
    const t = await db.checklistTemplate.findMany({ orderBy: { code: "asc" } });
    expect(t.map((x) => x.statusVocabulary)).toEqual([
      ["Pendiente", "Cumple", "No cumple", "No aplica"],
      ["Pendiente", "Vigente", "Por actualizar", "No aplica"],
    ]);
  });

  it("las plantillas v1 tienen 23 y 29 ítems en el orden original", async () => {
    const tv = await db.templateVersion.findMany({ include: { template: true, items: { orderBy: { position: "asc" }, include: { requirementVersion: { include: { requirement: true } } } } } });
    const ci = tv.find((t) => t.template.code === "CHECKLIST_INGRESO")!;
    const dl = tv.find((t) => t.template.code === "LIBRO_DOCUMENTOS_LEGALES")!;
    expect(ci.items.map((i) => i.requirementVersion.requirement.code)).toEqual(Array.from({ length: 23 }, (_, i) => `CI-${String(i + 1).padStart(2, "0")}`));
    expect(dl.items).toHaveLength(29);
  });

  it("reimportar el mismo archivo no duplica nada", async () => {
    const r = await importCatalog(original, "checklist.xlsx");
    expect(r.status).toBe("sin_cambios");
    expect(await db.requirementVersion.count()).toBe(52);
  });

  it("un archivo con un texto cambiado crea una versión BORRADOR sin borrar la aprobada", async () => {
    const buf = await modified((wb) => {
      wb.getWorksheet("Checklist ingreso")!.getCell("C4").value = "Texto modificado";
    });
    const r = await importCatalog(buf, "v2.xlsx");
    expect(r.requirements.newVersions).toBe(1);
    const versions = await db.requirementVersion.findMany({ where: { requirement: { code: "CI-01" } }, orderBy: { version: "asc" } });
    expect(versions.map((v) => [v.version, v.status])).toEqual([[1, "APROBADA"], [2, "BORRADOR"]]);
    // El catálogo vigente sigue usando la versión aprobada.
    expect((await listMasterCatalog()).find((x) => x.code === "CI-01")!.current.version).toBe(1);
  });

  it("solo la administración de la plataforma aprueba un borrador; las listas nuevas usan la versión aprobada", async () => {
    const buf = await modified((wb) => {
      wb.getWorksheet("Checklist ingreso")!.getCell("C4").value = "Texto modificado";
    });
    await importCatalog(buf, "v2.xlsx");
    const cx = await getAccessContext(s.users.adminX.id);
    await expect(listCatalogDrafts(cx)).rejects.toBeInstanceOf(AccessDenied);
    await db.user.update({ where: { id: s.users.adminA.id }, data: { isPlatformAdmin: true } });
    const pa = await getAccessContext(s.users.adminA.id);
    const [run] = await listCatalogDrafts(pa);
    expect(run.versions.map((v) => [v.requirement.code, v.originalText, v.previous?.originalText !== "Texto modificado"])).toEqual([["CI-01", "Texto modificado", true]]);
    await expect(decideCatalogDraft(pa, { importRunId: run.id, approve: true, note: "corto" })).rejects.toThrow();
    await expect(decideCatalogDraft(cx, { importRunId: run.id, approve: true, note: "Validado con la fuente oficial" })).rejects.toBeInstanceOf(AccessDenied);
    await decideCatalogDraft(pa, { importRunId: run.id, approve: true, note: "Validado con la fuente oficial" });
    expect((await listMasterCatalog()).find((x) => x.code === "CI-01")!.current.version).toBe(2);
    const r = await evaluateChecklist(cx, "CHECKLIST_INGRESO", {});
    expect(r.templateVersion).toBe(2);
    expect(r.items.find((i) => i.code === "CI-01")!.originalText).toBe("Texto modificado");
    expect(await listCatalogDrafts(pa)).toEqual([]);
    expect(await db.auditLog.count({ where: { action: "CATALOG_DRAFT_APPROVED" } })).toBe(1);
  });

  it("descartar un borrador deja el catálogo igual", async () => {
    await importCatalog(await modified((wb) => { wb.getWorksheet("Checklist ingreso")!.getCell("C4").value = "Otro texto"; }), "v2.xlsx");
    await db.user.update({ where: { id: s.users.adminA.id }, data: { isPlatformAdmin: true } });
    const pa = await getAccessContext(s.users.adminA.id);
    const [run] = await listCatalogDrafts(pa);
    await decideCatalogDraft(pa, { importRunId: run.id, approve: false, note: "No coincide con la fuente" });
    expect((await listMasterCatalog()).find((x) => x.code === "CI-01")!.current.version).toBe(1);
    expect((await evaluateChecklist(await getAccessContext(s.users.adminX.id), "CHECKLIST_INGRESO", {})).templateVersion).toBe(1);
  });

  it("si cambian los encabezados, se detiene sin importar", async () => {
    const buf = await modified((wb) => {
      wb.getWorksheet("Documentos legales")!.getCell("C3").value = "Otra cosa";
    });
    await expect(importCatalog(buf, "malo.xlsx")).rejects.toBeInstanceOf(ImportError);
  });

  it("detecta los 52 requisitos al leer el archivo, sin tocar la base", async () => {
    const p = await parseWorkbook(original);
    expect(p.checklist).toHaveLength(23);
    expect(p.documents).toHaveLength(29);
    expect(p.consultedAt?.toISOString().slice(0, 10)).toBe("2026-12-01");
  });
});

describe("Protección del catálogo", () => {
  it("una versión aprobada no se puede editar ni borrar", async () => {
    const v = await db.requirementVersion.findFirstOrThrow({ where: { status: "APROBADA" } });
    await expect(db.requirementVersion.update({ where: { id: v.id }, data: { originalText: "x" } })).rejects.toThrow();
    await expect(db.requirementVersion.delete({ where: { id: v.id } })).rejects.toThrow();
  });

  it("un requisito del catálogo maestro no puede limitarse a un contrato", async () => {
    await expect(
      db.requirement.create({ data: { code: "X-1", level: "EMPRESA", types: ["LEGAL"], category: "x", scopeContractId: s.contracts.contractAX.id } }),
    ).rejects.toThrow();
  });
});

describe("Evaluación de checklists", () => {
  it("sin datos, nada queda como «no aplica» salvo lo que solo se gatilla por un evento", async () => {
    const ctx = await getAccessContext(s.users.adminX.id);
    const r = await evaluateChecklist(ctx, "CHECKLIST_INGRESO", {});
    const noAplica = r.items.filter((i) => i.outcome === "NO_APLICA").map((i) => i.code);
    expect(noAplica).toEqual(["CI-21"]);
    expect(r.items.every((i) => i.explanation.length > 0)).toBe(true);
    expect(r.templateVersion).toBe(1);
  });

  it("con datos completos, los requisitos no aplicables no se exigen", async () => {
    const ctx = await getAccessContext(s.users.adminX.id);
    const r = await evaluateChecklist(ctx, "CHECKLIST_INGRESO", {
      trabajador: { vinculo: "CONTRATO_TRABAJO" },
      asignacion: { requiereEpp: false, operaEquiposOVehiculos: false, tareasCriticas: [], requiereAptitudEspecial: false, esAsignacionAFaena: true },
    });
    const by = Object.fromEntries(r.items.map((i) => [i.code, i.outcome]));
    expect(by["CI-13"]).toBe("NO_APLICA");
    expect(by["CI-19"]).toBe("NO_APLICA");
    expect(by["CI-22"]).toBe("NO_APLICA");
    expect(by["CI-01"]).toBe("APLICA");
    expect(by["CI-18"]).toBe("APLICA");
    // CI-20 sigue a DL-02, cuyo umbral aún no está confirmado.
    expect(by["CI-20"]).toBe("REVISION");
  });

  it("los umbrales por dotación quedan en revisión hasta confirmarse", async () => {
    const ctx = await getAccessContext(s.users.adminX.id);
    const facts = { empresa: { dotacion: 300 } };
    let r = await evaluateChecklist(ctx, "LIBRO_DOCUMENTOS_LEGALES", facts);
    for (const code of ["DL-02", "DL-18", "DL-19", "DL-20"]) {
      expect(r.items.find((i) => i.code === code)!.outcome).toBe("REVISION");
    }
    await db.applicabilityParameter.update({ where: { key: "umbral_riohs" }, data: { value: 10, confirmed: true } });
    r = await evaluateChecklist(ctx, "LIBRO_DOCUMENTOS_LEGALES", facts);
    expect(r.items.find((i) => i.code === "DL-02")!.outcome).toBe("APLICA");
    expect(r.items.find((i) => i.code === "DL-03")!.outcome).toBe("APLICA");
  });
});

describe("Requisitos propios de una mandante", () => {
  it("se aplican solo en los contratos de esa mandante", async () => {
    await createMandanteRequirement(await getAccessContext(s.users.adminA.id), {
      mandanteId: s.orgs.mandanteA.id, code: "A-ALC-01", level: "ASIGNACION", text: "Test de alcohol y drogas al ingreso a faena",
    });
    const ctxX = await getAccessContext(s.users.adminX.id);
    const enA = await evaluateChecklist(ctxX, "CHECKLIST_INGRESO", {}, { contractId: s.contracts.contractAX.id });
    const enB = await evaluateChecklist(ctxX, "CHECKLIST_INGRESO", {}, { contractId: s.contracts.contractBX.id });
    const sinContrato = await evaluateChecklist(ctxX, "CHECKLIST_INGRESO", {});
    expect(enA.items.some((i) => i.code === "A-ALC-01" && i.origin === "MANDANTE")).toBe(true);
    expect(enB.items.some((i) => i.code === "A-ALC-01")).toBe(false);
    expect(sinContrato.items.some((i) => i.code === "A-ALC-01")).toBe(false);
    expect(await db.requirement.count({ where: { ownerOrganizationId: null, code: "A-ALC-01" } })).toBe(0);
  });

  it("se listan solo para la propia mandante y al retirarlo deja de pedirse", async () => {
    const ctxA = await getAccessContext(s.users.adminA.id);
    const req = await createMandanteRequirement(ctxA, { mandanteId: s.orgs.mandanteA.id, code: "A-RET", level: "ASIGNACION", text: "Requisito a retirar" });
    expect((await listMandanteRequirements(ctxA))[0].requirements.map((r) => r.code)).toContain("A-RET");
    expect(await listMandanteRequirements(await getAccessContext(s.users.adminX.id))).toEqual([]);
    await expect(retireMandanteRequirement(await getAccessContext(s.users.adminX.id), req.id)).rejects.toBeInstanceOf(AccessDenied);
    expect(await retireMandanteRequirement(ctxA, req.id)).toBe(true);
    expect((await listMandanteRequirements(ctxA))[0].requirements.map((r) => r.code)).not.toContain("A-RET");
    const ev = await evaluateChecklist(await getAccessContext(s.users.adminX.id), "CHECKLIST_INGRESO", {}, { contractId: s.contracts.contractAX.id });
    expect(ev.items.some((i) => i.code === "A-RET")).toBe(false);
    expect(await db.requirementVersion.count({ where: { requirementId: req.id, status: "RETIRADA" } })).toBe(1);
  });

  it("un requisito limitado a una faena no aparece en otra faena", async () => {
    await createMandanteRequirement(await getAccessContext(s.users.adminA.id), {
      mandanteId: s.orgs.mandanteA.id, code: "A-F1", level: "ASIGNACION", text: "Inducción especial Faena A2",
      contractId: s.contracts.contractAY.id, siteId: s.sites.siteA2.id,
    });
    const ctxY = await getAccessContext(s.users.adminY.id);
    const conFaena = await evaluateChecklist(ctxY, "CHECKLIST_INGRESO", {}, { contractId: s.contracts.contractAY.id, siteId: s.sites.siteA2.id });
    const sinFaena = await evaluateChecklist(ctxY, "CHECKLIST_INGRESO", {}, { contractId: s.contracts.contractAY.id });
    expect(conFaena.items.some((i) => i.code === "A-F1")).toBe(true);
    expect(sinFaena.items.some((i) => i.code === "A-F1")).toBe(false);
  });

  it("no se puede evaluar con un contrato ajeno", async () => {
    const ctxY = await getAccessContext(s.users.adminY.id);
    await expect(evaluateChecklist(ctxY, "CHECKLIST_INGRESO", {}, { contractId: s.contracts.contractAX.id })).rejects.toBeInstanceOf(AccessDenied);
  });

  it("solo administradores o evaluadores de la propia mandante pueden crearlos", async () => {
    const base = { mandanteId: s.orgs.mandanteA.id, code: "A-X", level: "EMPRESA" as const, text: "x" };
    await expect(createMandanteRequirement(await getAccessContext(s.users.adminB.id), base)).rejects.toBeInstanceOf(AccessDenied);
    await expect(createMandanteRequirement(await getAccessContext(s.users.adminX.id), base)).rejects.toBeInstanceOf(AccessDenied);
    await expect(createMandanteRequirement(await getAccessContext(s.users.adminA.id), { ...base, code: "CI-99" })).rejects.toBeInstanceOf(AccessDenied);
    await expect(createMandanteRequirement(await getAccessContext(s.users.evaluadorA.id), base)).resolves.toBeDefined();
  });

  it("la base impide limitar un requisito a un contrato de otra mandante", async () => {
    await expect(
      createMandanteRequirement(await getAccessContext(s.users.adminA.id), {
        mandanteId: s.orgs.mandanteA.id, code: "A-Y", level: "EMPRESA", text: "x", contractId: s.contracts.contractBX.id,
      }),
    ).rejects.toThrow();
  });
});
