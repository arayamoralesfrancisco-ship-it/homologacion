import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { createAssignment, createWorker, ensureCompanyBook, getAssignment, getChecklist, ValidationError, decideApplicability } from "@/server/workers";
import { MAX_FILE_BYTES, readEvidence, retireEvidence, setCompanyBookSharing, uploadEvidence } from "@/server/evidence";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const file = (data: Buffer, name: string, type = "application/pdf") => new File([new Uint8Array(data)], name, { type });

let itemId: string;
let assignmentItemId: string;

beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(readFileSync("docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx"), "c.xlsx");
  const cx = await ctx(s.users.adminX.id);
  const book = await getChecklist(cx, await ensureCompanyBook(cx, s.orgs.contratistaX.id));
  itemId = book!.items.find((i) => i.requirementVersion.requirement.code === "DL-05")!.id;
  const w = await createWorker(cx, { employerId: s.orgs.contratistaX.id, rut: "12345678-5", firstName: "Ana", lastName: "Soto", position: "Soldadora", link: "CONTRATO_TRABAJO" });
  const a = await createAssignment(cx, { workerId: w.id, contractId: s.contracts.contractAX.id });
  const cl = await getChecklist(cx, (await getAssignment(cx, a.id))!.checklistId!);
  assignmentItemId = cl!.items.find((i) => i.requirementVersion.requirement.code === "CI-01")!.id;
});

describe("Carga de documentos", () => {
  it("acepta PDF y PNG reales, guarda huella y crea versiones", async () => {
    const cx = await ctx(s.users.adminX.id);
    const v1 = await uploadEvidence(cx, { itemId, file: file(PDF, "matriz.pdf") });
    const v2 = await uploadEvidence(cx, { itemId, file: file(PNG, "foto.png", "image/png"), expiresAt: new Date("2027-01-01") });
    expect([v1.version, v2.version]).toEqual([1, 2]);
    expect(v2.mimeType).toBe("image/png");
    const all = await db.evidenceVersion.findMany({ orderBy: { version: "asc" } });
    expect(all.map((v) => v.status)).toEqual(["REEMPLAZADA", "VIGENTE"]);
    expect(all[0].sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("rechaza archivos cuyo contenido no es PDF/JPG/PNG aunque se llamen .pdf", async () => {
    const exe = Buffer.from("MZ\x90\x00 programa");
    await expect(uploadEvidence(await ctx(s.users.adminX.id), { itemId, file: file(exe, "contrato.pdf") })).rejects.toThrow("Formato no aceptado");
  });

  it("rechaza archivos vacíos o de más de 4 MB", async () => {
    const cx = await ctx(s.users.adminX.id);
    await expect(uploadEvidence(cx, { itemId, file: file(Buffer.alloc(0), "a.pdf") })).rejects.toBeInstanceOf(ValidationError);
    const big = Buffer.concat([PDF, Buffer.alloc(MAX_FILE_BYTES)]);
    await expect(uploadEvidence(cx, { itemId, file: file(big, "a.pdf") })).rejects.toThrow("4 MB");
  });

  it("limpia el nombre del archivo", async () => {
    const v = await uploadEvidence(await ctx(s.users.adminX.id), { itemId, file: file(PDF, "../../etc/pass<wd>.pdf") });
    expect(v.fileName).not.toContain("/");
    expect(v.fileName).not.toContain("<");
    expect(v.fileName.endsWith(".pdf")).toBe(true);
  });

  it("solo la empresa dueña carga, y no en requisitos que no corresponden", async () => {
    await expect(uploadEvidence(await ctx(s.users.adminY.id), { itemId, file: file(PDF, "a.pdf") })).rejects.toBeInstanceOf(AccessDenied);
    await expect(uploadEvidence(await ctx(s.users.adminA.id), { itemId, file: file(PDF, "a.pdf") })).rejects.toBeInstanceOf(AccessDenied);
    await decideApplicability(await ctx(s.users.adminX.id), itemId, "NO_APLICA", "La empresa no tiene trabajadores en este período");
    await expect(uploadEvidence(await ctx(s.users.adminX.id), { itemId, file: file(PDF, "a.pdf") })).rejects.toThrow("no corresponde");
  });
});

describe("Descarga autorizada", () => {
  it("la mandante de la asignación descarga; otra mandante y otra contratista no", async () => {
    const v = await uploadEvidence(await ctx(s.users.adminX.id), { itemId: assignmentItemId, file: file(PDF, "contrato.pdf") });
    const okA = await readEvidence(await ctx(s.users.evaluadorA.id), v.id, null);
    expect(okA!.data.equals(PDF)).toBe(true);
    expect(await readEvidence(await ctx(s.users.adminB.id), v.id, null)).toBeNull();
    expect(await readEvidence(await ctx(s.users.adminY.id), v.id, null)).toBeNull();
    const logs = await db.auditLog.count({ where: { action: "EVIDENCE_DOWNLOADED", entityId: v.id } });
    expect(logs).toBe(1);
  });

  it("el libro de la empresa solo lo ve una mandante si la contratista lo autorizó", async () => {
    const v = await uploadEvidence(await ctx(s.users.adminX.id), { itemId, file: file(PDF, "matriz.pdf") });
    expect(await readEvidence(await ctx(s.users.adminA.id), v.id, null)).toBeNull();
    await setCompanyBookSharing(await ctx(s.users.adminX.id), s.rels.relAX.id, true);
    expect(await readEvidence(await ctx(s.users.adminA.id), v.id, null)).not.toBeNull();
    // Autorizar a A no autoriza a B.
    expect(await readEvidence(await ctx(s.users.adminB.id), v.id, null)).toBeNull();
    const bookId = (await db.checklist.findFirstOrThrow({ where: { kind: "LIBRO_EMPRESA" } })).id;
    expect(await getChecklist(await ctx(s.users.adminB.id), bookId)).toBeNull();
    expect(await getChecklist(await ctx(s.users.adminA.id), bookId)).not.toBeNull();
  });

  it("solo el administrador de la contratista autoriza compartir", async () => {
    await expect(setCompanyBookSharing(await ctx(s.users.adminA.id), s.rels.relAX.id, true)).rejects.toBeInstanceOf(AccessDenied);
  });

  it("detecta si el archivo almacenado fue alterado", async () => {
    const v = await uploadEvidence(await ctx(s.users.adminX.id), { itemId, file: file(PDF, "m.pdf") });
    writeFileSync(path.join(process.env.STORAGE_DIR!, v.storageKey), "alterado");
    await expect(readEvidence(await ctx(s.users.adminX.id), v.id, null)).rejects.toThrow("huella");
  });
});

describe("Historial", () => {
  it("retirar no borra; el contenido de una versión no se puede modificar ni eliminar", async () => {
    const cx = await ctx(s.users.adminX.id);
    const v = await uploadEvidence(cx, { itemId, file: file(PDF, "m.pdf") });
    await retireEvidence(cx, v.id, "Archivo equivocado");
    const r = await db.evidenceVersion.findUniqueOrThrow({ where: { id: v.id } });
    expect(r.status).toBe("RETIRADA");
    expect(await readEvidence(cx, v.id, null)).toBeNull();
    await expect(db.evidenceVersion.update({ where: { id: v.id }, data: { sha256: "x" } })).rejects.toThrow();
    await expect(db.evidenceVersion.delete({ where: { id: v.id } })).rejects.toThrow();
  });
});
