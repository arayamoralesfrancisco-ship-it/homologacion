import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { anonymizeWorker, createAssignment, createWorker, exportWorkerData, getAssignment, getChecklist } from "@/server/workers";
import { uploadEvidence } from "@/server/evidence";
import { reviewEvidence } from "@/server/review";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
let workerId: string;

beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(readFileSync("docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx"), "c.xlsx");
  const cx = await ctx(s.users.adminX.id);
  workerId = (await createWorker(cx, { employerId: s.orgs.contratistaX.id, rut: "12345678-5", firstName: "Ana", lastName: "Soto", position: "Soldadora", link: "CONTRATO_TRABAJO" })).id;
  const a = await createAssignment(cx, { workerId, contractId: s.contracts.contractAX.id });
  const cl = await getChecklist(cx, (await getAssignment(cx, a.id))!.checklistId!);
  const item = cl!.items.find((i) => i.requirementVersion.requirement.code === "CI-01")!;
  const v = await uploadEvidence(cx, { itemId: item.id, file: new File([new Uint8Array(Buffer.from("%PDF-1.4\n%%EOF"))], "ana-soto.pdf", { type: "application/pdf" }) });
  await reviewEvidence(await ctx(s.users.evaluadorA.id), { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "OBSERVADO", comment: "Falta firma" });
});

describe("Datos personales de un trabajador", () => {
  it("la empresa empleadora exporta todo lo guardado; la mandante no puede", async () => {
    const d = await exportWorkerData(await ctx(s.users.adminX.id), workerId);
    expect(d.worker!.rut).toBe("12345678-5");
    const versions = d.worker!.assignments[0].checklists[0].items.flatMap((i) => i.evidence?.versions ?? []);
    expect(versions.map((v) => [v.fileName, v.reviews[0]?.comment])).toEqual([["ana-soto.pdf", "Falta firma"]]);
    await expect(exportWorkerData(await ctx(s.users.adminA.id), workerId)).rejects.toBeInstanceOf(AccessDenied);
    await expect(exportWorkerData(await ctx(s.users.adminY.id), workerId)).rejects.toBeInstanceOf(AccessDenied);
    expect(await db.auditLog.count({ where: { action: "WORKER_DATA_EXPORTED" } })).toBe(1);
  });

  it("anonimizar reemplaza su identidad, finaliza asignaciones y conserva los documentos", async () => {
    await expect(anonymizeWorker(await ctx(s.users.evaluadorA.id), workerId, "Solicitud recibida")).rejects.toBeInstanceOf(AccessDenied);
    await expect(anonymizeWorker(await ctx(s.users.adminX.id), workerId, "corto")).rejects.toThrow();
    await anonymizeWorker(await ctx(s.users.adminX.id), workerId, "Solicitud de la persona del 7-12-2026");
    const w = await db.worker.findUniqueOrThrow({ where: { id: workerId }, include: { assignments: true } });
    expect([w.firstName, w.lastName, w.active, w.rut.startsWith("ANON-")]).toEqual(["Persona", "anonimizada", false, true]);
    expect(w.assignments.every((a) => a.status === "FINALIZADA")).toBe(true);
    expect(await db.evidenceVersion.count()).toBe(1);
    // Se puede volver a registrar a otra persona con el mismo RUT original.
    await createWorker(await ctx(s.users.adminX.id), { employerId: s.orgs.contratistaX.id, rut: "12345678-5", firstName: "Ana", lastName: "Soto", position: "x", link: "CONTRATO_TRABAJO" });
  });
});
