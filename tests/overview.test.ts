import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { createAssignment, createWorker, getAssignment, getChecklist } from "@/server/workers";
import { uploadEvidence } from "@/server/evidence";
import { reviewEvidence } from "@/server/review";
import { listNotifications, markRead, runExpiryAlerts, setPreference, unreadCount } from "@/server/notifications";
import { getOverview, listAssignmentStates, listExpiring } from "@/server/overview";
import { buildReport, safeCell, toCsv, toPdf, toXlsx } from "@/server/reports";
import { GET as cronGET } from "@/app/api/cron/vencimientos/route";
import { addDays, startOfToday } from "@/lib/dates";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
const pdf = () => new File([new Uint8Array(Buffer.from("%PDF-1.4\n%%EOF"))], "doc.pdf", { type: "application/pdf" });
let assignmentId: string;
let ci01: string;

beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(readFileSync("docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx"), "c.xlsx");
  const cx = await ctx(s.users.adminX.id);
  const w = await createWorker(cx, { employerId: s.orgs.contratistaX.id, rut: "12345678-5", firstName: "Ana", lastName: "=Soto", position: "Soldadora", link: "CONTRATO_TRABAJO" });
  assignmentId = (await createAssignment(cx, { workerId: w.id, contractId: s.contracts.contractAX.id })).id;
  const cl = await getChecklist(cx, (await getAssignment(cx, assignmentId))!.checklistId!);
  ci01 = cl!.items.find((i) => i.requirementVersion.requirement.code === "CI-01")!.id;
});

describe("Avisos", () => {
  it("cargar avisa a la mandante del contrato; observar avisa a la contratista; nadie más recibe", async () => {
    const v = await uploadEvidence(await ctx(s.users.adminX.id), { itemId: ci01, file: pdf() });
    expect(await unreadCount(s.users.evaluadorA.id)).toBe(1);
    expect(await unreadCount(s.users.adminB.id)).toBe(0);
    await reviewEvidence(await ctx(s.users.evaluadorA.id), { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "OBSERVADO", comment: "Falta la firma del trabajador" });
    const nx = await listNotifications(await ctx(s.users.adminX.id));
    expect(nx.map((n) => n.kind)).toContain("DOCUMENTO_OBSERVADO");
    expect(nx.find((n) => n.kind === "DOCUMENTO_OBSERVADO")!.body).toBe("Falta la firma del trabajador");
    expect(await unreadCount(s.users.adminY.id)).toBe(0);
  });

  it("respeta las preferencias y solo marca como leídos los avisos propios", async () => {
    await setPreference(await ctx(s.users.evaluadorA.id), "DOCUMENTO_POR_REVISAR", false);
    await uploadEvidence(await ctx(s.users.adminX.id), { itemId: ci01, file: pdf() });
    expect(await unreadCount(s.users.evaluadorA.id)).toBe(0);
    expect(await unreadCount(s.users.adminA.id)).toBe(1);
    await markRead(await ctx(s.users.evaluadorA.id), "ALL");
    expect(await unreadCount(s.users.adminA.id)).toBe(1);
    await markRead(await ctx(s.users.adminA.id), "ALL");
    expect(await unreadCount(s.users.adminA.id)).toBe(0);
  });
});

describe("Vencimientos", () => {
  it("avisa una sola vez por documento y estado, a la empresa y a la mandante del contrato", async () => {
    await uploadEvidence(await ctx(s.users.adminX.id), { itemId: ci01, file: pdf(), expiresAt: addDays(startOfToday(), 10) });
    await db.notification.deleteMany({});
    const r1 = await runExpiryAlerts();
    expect(r1.checked).toBe(1);
    const r2 = await runExpiryAlerts();
    expect(r2.sent).toBe(0);
    expect((await listNotifications(await ctx(s.users.adminX.id))).map((n) => n.kind)).toEqual(["DOCUMENTO_POR_VENCER"]);
    expect(await unreadCount(s.users.evaluadorA.id)).toBe(1);
    expect(await unreadCount(s.users.adminB.id)).toBe(0);
    // Cuando ya venció, llega un segundo aviso distinto.
    const r3 = await runExpiryAlerts(addDays(new Date(), 11));
    expect(r3.sent).toBeGreaterThan(0);
  });

  it("la lista de vencimientos respeta el aislamiento", async () => {
    await uploadEvidence(await ctx(s.users.adminX.id), { itemId: ci01, file: pdf(), expiresAt: addDays(startOfToday(), -1) });
    expect((await listExpiring(await ctx(s.users.adminA.id)))[0].expired).toBe(true);
    expect(await listExpiring(await ctx(s.users.adminB.id))).toEqual([]);
    expect(await listExpiring(await ctx(s.users.adminY.id))).toEqual([]);
  });

  it("la tarea diaria exige la clave secreta", async () => {
    process.env.CRON_SECRET = "clave-de-prueba-larga";
    expect((await cronGET(new Request("http://x/api/cron/vencimientos"))).status).toBe(401);
    expect((await cronGET(new Request("http://x/api/cron/vencimientos", { headers: { authorization: "Bearer otra" } }))).status).toBe(401);
    expect((await cronGET(new Request("http://x/api/cron/vencimientos", { headers: { authorization: "Bearer clave-de-prueba-larga" } }))).status).toBe(200);
    delete process.env.CRON_SECRET;
    expect((await cronGET(new Request("http://x/api/cron/vencimientos", { headers: { authorization: "Bearer undefined" } }))).status).toBe(401);
  });
});

describe("Inicio y pendientes", () => {
  it("la contratista ve lo que le falta; la mandante ve lo que debe revisar", async () => {
    const ox = await getOverview(await ctx(s.users.adminX.id));
    expect(ox.isContratista).toBe(true);
    expect(ox.documentosFaltantes).toBeGreaterThan(0);
    expect(ox.asignacionesActivas).toBe(1);
    expect(ox.habilitados).toBe(0);
    await uploadEvidence(await ctx(s.users.adminX.id), { itemId: ci01, file: pdf() });
    const oa = await getOverview(await ctx(s.users.evaluadorA.id));
    expect(oa.inbox.length).toBe(1);
    const ob = await getOverview(await ctx(s.users.adminB.id));
    expect(ob.inbox.length).toBe(0);
    expect(ob.asignacionesActivas).toBe(0);
  });
});

describe("Informes", () => {
  it("solo incluyen lo que la persona puede ver", async () => {
    const a = await buildReport(await ctx(s.users.adminA.id), "trabajadores");
    expect(a.rows.length).toBe(1);
    expect(await buildReport(await ctx(s.users.adminB.id), "trabajadores")).toMatchObject({ rows: [] });
    expect((await buildReport(await ctx(s.users.adminY.id), "detalle")).rows).toEqual([]);
    const filtered = await buildReport(await ctx(s.users.adminX.id), "trabajadores", { contractId: s.contracts.contractBX.id });
    expect(filtered.rows).toEqual([]);
    const h = await buildReport(await ctx(s.users.adminA.id), "homologaciones");
    expect(h.rows.every((r) => r[1] !== "Mandante B")).toBe(true);
  });

  it("filtra por período y faena, y genera PDF", async () => {
    const cA = await ctx(s.users.adminA.id);
    const today = new Date(new Date().toISOString().slice(0, 10));
    expect((await buildReport(cA, "trabajadores", { from: today, to: today })).rows.length).toBe(1);
    const past = new Date("2020-01-01");
    expect((await buildReport(cA, "trabajadores", { from: past, to: past })).rows).toEqual([]);
    expect((await buildReport(cA, "trabajadores", { siteId: s.sites.siteA2.id })).rows).toEqual([]);
    const pdf = await toPdf(await buildReport(cA, "detalle"), "Detalle de requisitos", "Generado — prueba ñandú ✓");
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect((await toPdf({ columns: ["a"], rows: [] }, "Vacío", "")).length).toBeGreaterThan(500);
  });

  it("protege contra fórmulas en CSV y Excel", async () => {
    expect(safeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(safeCell("+56 9")).toBe("'+56 9");
    expect(safeCell(5)).toBe(5);
    const t = await buildReport(await ctx(s.users.adminX.id), "trabajadores");
    const csv = toCsv(t);
    expect(csv.startsWith("﻿Trabajador;RUT")).toBe(true);
    const evil = toCsv({ columns: ["a"], rows: [["=1+1"], ["x;y"]] });
    expect(evil).toContain("'=1+1");
    expect(evil).toContain('"x;y"');
    const xlsx = await toXlsx(t, "Prueba");
    expect(xlsx.subarray(0, 2).toString()).toBe("PK");
  });

  it("el estado del trabajador en el informe coincide con el de la pantalla", async () => {
    const rows = await listAssignmentStates(await ctx(s.users.adminX.id));
    expect(rows[0].habilitation).toBe("SIN_DECISION");
    expect(rows[0].summary.FALTA).toBeGreaterThan(0);
  });
});
