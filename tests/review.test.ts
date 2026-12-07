import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { createAssignment, createWorker, decideApplicability, ensureCompanyBook, getAssignment, getChecklist, ValidationError } from "@/server/workers";
import { listReuseCandidates, reuseEvidence, setCompanyBookSharing, uploadEvidence } from "@/server/evidence";
import {
  decideHabilitation,
  effectiveHabilitation,
  getAssignmentCompliance,
  getCompanyHomologation,
  itemStatus,
  listObservations,
  listReviewInbox,
  respondToReview,
  reviewEvidence,
  summarize,
} from "@/server/review";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
const PDF = Buffer.from("%PDF-1.4\n%%EOF");
const pdf = () => new File([new Uint8Array(PDF)], "doc.pdf", { type: "application/pdf" });

let assignmentId: string;
let checklistId: string;
let ci01: string;
let bookId: string;

beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(readFileSync("docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx"), "c.xlsx");
  const cx = await ctx(s.users.adminX.id);
  bookId = await ensureCompanyBook(cx, s.orgs.contratistaX.id);
  const w = await createWorker(cx, { employerId: s.orgs.contratistaX.id, rut: "12345678-5", firstName: "Ana", lastName: "Soto", position: "Soldadora", link: "CONTRATO_TRABAJO" });
  assignmentId = (await createAssignment(cx, { workerId: w.id, contractId: s.contracts.contractAX.id })).id;
  checklistId = (await getAssignment(cx, assignmentId))!.checklistId!;
  ci01 = (await getChecklist(cx, checklistId))!.items.find((i) => i.requirementVersion.requirement.code === "CI-01")!.id;
});

async function upload(itemId: string, expiresAt?: Date) {
  return uploadEvidence(await ctx(s.users.adminX.id), { itemId, file: pdf(), expiresAt });
}

/** Deja el checklist completo: lo dudoso se resuelve como «no corresponde» y lo exigible se carga y aprueba. */
async function completeChecklist() {
  const cx = await ctx(s.users.adminX.id);
  const ce = await ctx(s.users.evaluadorA.id);
  const cl = (await getChecklist(cx, checklistId))!;
  for (const i of cl.items) {
    if (i.applicability === "REVISION") await decideApplicability(cx, i.id, "NO_APLICA", "No corresponde en esta prueba");
  }
  for (const i of (await getChecklist(cx, checklistId))!.items.filter((x) => x.applicability === "APLICA")) {
    const v = await upload(i.id);
    await reviewEvidence(ce, { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" });
  }
}

describe("Estados (funciones puras)", () => {
  const A = "a";
  const r = (outcome: "APROBADO" | "OBSERVADO", t: number, mandanteId = A) => ({ mandanteId, outcome, createdAt: new Date(t) });
  it("calcula el estado de cada requisito", () => {
    expect(itemStatus({ applicability: "NO_APLICA", current: null }, A)).toBe("NO_CORRESPONDE");
    expect(itemStatus({ applicability: "REVISION", current: null }, A)).toBe("POR_CONFIRMAR");
    expect(itemStatus({ applicability: "APLICA", current: null }, A)).toBe("FALTA");
    expect(itemStatus({ applicability: "APLICA", current: { expiresAt: null, reviews: [] } }, A)).toBe("EN_REVISION");
    expect(itemStatus({ applicability: "APLICA", current: { expiresAt: null, reviews: [r("OBSERVADO", 1), r("APROBADO", 2)] } }, A)).toBe("APROBADO");
    expect(itemStatus({ applicability: "APLICA", current: { expiresAt: null, reviews: [r("APROBADO", 1, "b")] } }, A)).toBe("EN_REVISION");
    expect(
      itemStatus({ applicability: "APLICA", current: { expiresAt: new Date("2020-01-01"), reviews: [r("APROBADO", 1)] } }, A, new Date("2026-01-01")),
    ).toBe("VENCIDO");
  });
  it("solo está completo si todo lo exigible está aprobado", () => {
    expect(summarize(["APROBADO", "NO_CORRESPONDE"]).complete).toBe(true);
    expect(summarize(["APROBADO", "EN_REVISION"]).complete).toBe(false);
    expect(summarize(["NO_CORRESPONDE"]).complete).toBe(false);
    expect(summarize([]).complete).toBe(false);
  });
  it("una habilitación deja de valer si el cumplimiento cae", () => {
    expect(effectiveHabilitation(null, summarize(["APROBADO"]))).toBe("SIN_DECISION");
    expect(effectiveHabilitation({ outcome: "HABILITADO" }, summarize(["APROBADO"]))).toBe("HABILITADO");
    expect(effectiveHabilitation({ outcome: "HABILITADO" }, summarize(["VENCIDO"]))).toBe("REQUIERE_REVISION");
    expect(effectiveHabilitation({ outcome: "NO_HABILITADO" }, summarize(["APROBADO"]))).toBe("NO_HABILITADO");
  });
});

describe("Revisión de documentos", () => {
  it("la mandante del contrato aprueba; otra mandante y la contratista no pueden revisar", async () => {
    const v = await upload(ci01);
    await expect(reviewEvidence(await ctx(s.users.adminB.id), { versionId: v.id, mandanteId: s.orgs.mandanteB.id, outcome: "APROBADO" })).rejects.toBeInstanceOf(AccessDenied);
    // Aunque diga ser de la mandante A, no lo es.
    await expect(reviewEvidence(await ctx(s.users.adminB.id), { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" })).rejects.toBeInstanceOf(AccessDenied);
    await expect(reviewEvidence(await ctx(s.users.adminX.id), { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" })).rejects.toBeInstanceOf(AccessDenied);
    await reviewEvidence(await ctx(s.users.evaluadorA.id), { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" });
    const c = await getAssignmentCompliance(await ctx(s.users.adminX.id), assignmentId);
    expect(c!.items.find((i) => i.itemId === ci01)!.status).toBe("APROBADO");
  });

  it("observar exige explicar; corregir con una versión nueva vuelve a revisión", async () => {
    const ce = await ctx(s.users.evaluadorA.id);
    const v1 = await upload(ci01);
    await expect(reviewEvidence(ce, { versionId: v1.id, mandanteId: s.orgs.mandanteA.id, outcome: "OBSERVADO", comment: "mal" })).rejects.toBeInstanceOf(ValidationError);
    await reviewEvidence(ce, { versionId: v1.id, mandanteId: s.orgs.mandanteA.id, outcome: "OBSERVADO", comment: "Falta la firma del trabajador" });
    const status = async () => (await getAssignmentCompliance(ce, assignmentId))!.items.find((i) => i.itemId === ci01)!.status;
    expect(await status()).toBe("OBSERVADO");
    const v2 = await upload(ci01);
    expect(await status()).toBe("EN_REVISION");
    // La versión reemplazada ya no se revisa.
    await expect(reviewEvidence(ce, { versionId: v1.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" })).rejects.toBeInstanceOf(ValidationError);
    await reviewEvidence(ce, { versionId: v2.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" });
    expect(await status()).toBe("APROBADO");
    // La contratista ve la observación anterior en el historial.
    const cl = await getChecklist(await ctx(s.users.adminX.id), checklistId);
    const versions = cl!.items.find((i) => i.id === ci01)!.evidence!.versions;
    expect(versions.find((v) => v.id === v1.id)!.reviews[0].comment).toBe("Falta la firma del trabajador");
  });

  it("el historial de revisiones no se puede editar ni borrar", async () => {
    const v = await upload(ci01);
    const r = await reviewEvidence(await ctx(s.users.evaluadorA.id), { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" });
    await expect(db.evidenceReview.update({ where: { id: r.id }, data: { outcome: "RECHAZADO" } })).rejects.toThrow();
    await expect(db.evidenceReview.delete({ where: { id: r.id } })).rejects.toThrow();
  });

  it("libro de la empresa: cada mandante revisa por su cuenta y solo si se lo compartieron", async () => {
    const cx = await ctx(s.users.adminX.id);
    const dl05 = (await getChecklist(cx, bookId))!.items.find((i) => i.requirementVersion.requirement.code === "DL-05")!.id;
    const v = await upload(dl05);
    const ca = await ctx(s.users.adminA.id);
    const cb = await ctx(s.users.adminB.id);
    await expect(reviewEvidence(ca, { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" })).rejects.toBeInstanceOf(AccessDenied);
    await setCompanyBookSharing(cx, s.rels.relAX.id, true);
    await setCompanyBookSharing(cx, s.rels.relBX.id, true);
    await reviewEvidence(ca, { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" });
    await reviewEvidence(cb, { versionId: v.id, mandanteId: s.orgs.mandanteB.id, outcome: "RECHAZADO", comment: "Documento ilegible, cargar de nuevo" });

    const st = async (c: Awaited<ReturnType<typeof ctx>>, relId: string) => (await getCompanyHomologation(c, relId))!.items.find((i) => i.itemId === dl05)!.status;
    expect(await st(ca, s.rels.relAX.id)).toBe("APROBADO");
    expect(await st(cb, s.rels.relBX.id)).toBe("RECHAZADO");
    // A no ve la revisión de B; la contratista ve ambas.
    const reviewsOf = async (c: Awaited<ReturnType<typeof ctx>>) => (await getChecklist(c, bookId))!.items.find((i) => i.id === dl05)!.evidence!.versions[0].reviews;
    expect((await reviewsOf(ca)).map((r) => r.mandanteId)).toEqual([s.orgs.mandanteA.id]);
    expect((await reviewsOf(cx)).length).toBe(2);
    // A no puede ver la homologación de B.
    expect(await getCompanyHomologation(ca, s.rels.relBX.id)).toBeNull();
  });
});

describe("Responder una observación sin subir otro archivo", () => {
  it("la contratista responde, vuelve a revisión y la mandante decide", async () => {
    const ce = await ctx(s.users.evaluadorA.id);
    const cx = await ctx(s.users.adminX.id);
    const v = await upload(ci01);
    const r = await reviewEvidence(ce, { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "OBSERVADO", comment: "Falta la firma del trabajador" });
    const status = async () => (await getAssignmentCompliance(ce, assignmentId))!.items.find((i) => i.itemId === ci01)!.status;
    expect((await listObservations(cx)).map((o) => o.reviewId)).toEqual([r.id]);

    await expect(respondToReview(cx, { reviewId: r.id, text: "corto" })).rejects.toBeInstanceOf(ValidationError);
    await expect(respondToReview(ce, { reviewId: r.id, text: "La mandante no puede responder" })).rejects.toBeInstanceOf(AccessDenied);
    await expect(respondToReview(await ctx(s.users.adminY.id), { reviewId: r.id, text: "Otra contratista no puede responder" })).rejects.toBeInstanceOf(AccessDenied);
    await respondToReview(cx, { reviewId: r.id, text: "La firma está en la página 2 del documento" });
    await expect(respondToReview(cx, { reviewId: r.id, text: "Segunda respuesta no permitida" })).rejects.toBeInstanceOf(ValidationError);

    expect(await status()).toBe("EN_REVISION");
    expect(await listObservations(cx)).toEqual([]);
    expect((await listReviewInbox(ce)).map((x) => x.response)).toEqual(["La firma está en la página 2 del documento"]);
    expect(await listReviewInbox(await ctx(s.users.adminB.id))).toEqual([]);

    await reviewEvidence(ce, { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" });
    expect(await status()).toBe("APROBADO");
    expect(await listReviewInbox(ce)).toEqual([]);
    const resp = await db.reviewResponse.findFirstOrThrow({ where: { reviewId: r.id } });
    await expect(db.reviewResponse.update({ where: { id: resp.id }, data: { text: "Texto cambiado después" } })).rejects.toThrow();
  });
});

describe("Reutilizar un documento en otra asignación", () => {
  it("solo el mismo trabajador y requisito; la otra mandante lo revisa por su cuenta", async () => {
    const cx = await ctx(s.users.adminX.id);
    const workerId = (await db.workerAssignment.findUniqueOrThrow({ where: { id: assignmentId } })).workerId;
    const otherId = (await createAssignment(cx, { workerId, contractId: s.contracts.contractBX.id })).id;
    const v = await upload(ci01);
    const cand = await listReuseCandidates(cx, otherId);
    const [targetItem] = Object.keys(cand);
    expect(Object.keys(cand)).toHaveLength(1);
    expect(cand[targetItem][0].versionId).toBe(v.id);
    expect(await listReuseCandidates(await ctx(s.users.adminB.id), otherId)).toEqual({});

    await expect(reuseEvidence(await ctx(s.users.adminY.id), { itemId: targetItem, sourceVersionId: v.id })).rejects.toBeInstanceOf(AccessDenied);
    const otherCl = (await getChecklist(cx, (await getAssignment(cx, otherId))!.checklistId!))!;
    const wrongItem = otherCl.items.find((i) => i.id !== targetItem && i.applicability !== "NO_APLICA")!.id;
    await expect(reuseEvidence(cx, { itemId: wrongItem, sourceVersionId: v.id })).rejects.toBeInstanceOf(AccessDenied);

    const copy = await reuseEvidence(cx, { itemId: targetItem, sourceVersionId: v.id });
    expect(copy.sha256).toBe(v.sha256);
    expect(copy.storageKey).not.toBe(v.storageKey);
    expect((await listReviewInbox(await ctx(s.users.adminB.id))).map((x) => x.versionId)).toEqual([copy.id]);
    expect(await db.auditLog.count({ where: { action: "EVIDENCE_REUSED", entityId: copy.id } })).toBe(1);
  });
});

describe("Bandeja de revisión", () => {
  it("muestra solo lo pendiente de la propia mandante", async () => {
    const v = await upload(ci01);
    const ca = await ctx(s.users.evaluadorA.id);
    expect((await listReviewInbox(ca)).map((x) => x.versionId)).toEqual([v.id]);
    expect(await listReviewInbox(await ctx(s.users.adminB.id))).toEqual([]);
    expect(await listReviewInbox(await ctx(s.users.adminX.id))).toEqual([]);
    await reviewEvidence(ca, { versionId: v.id, mandanteId: s.orgs.mandanteA.id, outcome: "APROBADO" });
    expect(await listReviewInbox(ca)).toEqual([]);
  });
});

describe("Habilitación del trabajador", () => {
  it("no se habilita con requisitos pendientes, y solo decide la mandante del contrato", async () => {
    const ce = await ctx(s.users.evaluadorA.id);
    await expect(decideHabilitation(ce, { scope: "ASIGNACION", subjectId: assignmentId, outcome: "HABILITADO", reason: "Todo en orden según revisión" })).rejects.toThrow("Solo se puede habilitar");
    await expect(decideHabilitation(await ctx(s.users.adminX.id), { scope: "ASIGNACION", subjectId: assignmentId, outcome: "HABILITADO", reason: "Me habilito a mí mismo" })).rejects.toBeInstanceOf(AccessDenied);
    await expect(decideHabilitation(await ctx(s.users.adminB.id), { scope: "ASIGNACION", subjectId: assignmentId, outcome: "NO_HABILITADO", reason: "No es mi contrato" })).rejects.toBeInstanceOf(AccessDenied);
    // «No habilitado» sí se puede decidir con motivo.
    await decideHabilitation(ce, { scope: "ASIGNACION", subjectId: assignmentId, outcome: "NO_HABILITADO", reason: "Faltan documentos obligatorios" });
    expect((await getAssignmentCompliance(ce, assignmentId))!.state).toBe("NO_HABILITADO");
  });

  it("con todo aprobado se habilita; si un documento cambia, pasa a requerir revisión", async () => {
    await completeChecklist();
    const ce = await ctx(s.users.evaluadorA.id);
    expect((await getAssignmentCompliance(ce, assignmentId))!.summary.complete).toBe(true);
    await decideHabilitation(ce, { scope: "ASIGNACION", subjectId: assignmentId, outcome: "HABILITADO", reason: "Documentación revisada y aprobada" });
    expect((await getAssignmentCompliance(ce, assignmentId))!.state).toBe("HABILITADO");
    await upload(ci01, new Date("2020-01-01")); // versión nueva, vencida
    const c = (await getAssignmentCompliance(ce, assignmentId))!;
    expect(c.state).toBe("REQUIERE_REVISION");
    expect(c.items.find((i) => i.itemId === ci01)!.status).toBe("VENCIDO");
  });

  it("la habilitación es por asignación: no se traslada a otra", async () => {
    await completeChecklist();
    const ce = await ctx(s.users.evaluadorA.id);
    await decideHabilitation(ce, { scope: "ASIGNACION", subjectId: assignmentId, outcome: "HABILITADO", reason: "Documentación revisada y aprobada" });
    const cx = await ctx(s.users.adminX.id);
    const worker = (await getAssignment(cx, assignmentId))!.worker;
    const other = await createAssignment(cx, { workerId: worker.id, contractId: s.contracts.contractBX.id });
    expect((await getAssignmentCompliance(cx, other.id))!.state).toBe("SIN_DECISION");
  });

  it("la base rechaza decisiones con una mandante que no corresponde y no permite editarlas", async () => {
    await expect(
      db.habilitationDecision.create({
        data: { scope: "ASIGNACION", assignmentId, mandanteId: s.orgs.mandanteB.id, outcome: "NO_HABILITADO", reason: "Intento indebido", snapshot: {}, decidedById: s.users.adminB.id },
      }),
    ).rejects.toThrow();
    const d = await decideHabilitation(await ctx(s.users.evaluadorA.id), { scope: "ASIGNACION", subjectId: assignmentId, outcome: "NO_HABILITADO", reason: "Faltan documentos" });
    await expect(db.habilitationDecision.update({ where: { id: d.id }, data: { outcome: "HABILITADO" } })).rejects.toThrow();
  });
});

describe("Homologación de la empresa", () => {
  it("sin libro compartido la mandante no puede homologar", async () => {
    const h = await getCompanyHomologation(await ctx(s.users.adminA.id), s.rels.relAX.id);
    expect(h!.canDecide).toBe(false);
    expect(h!.items).toEqual([]);
    await expect(
      decideHabilitation(await ctx(s.users.adminA.id), { scope: "EMPRESA", subjectId: s.rels.relAX.id, outcome: "NO_HABILITADO", reason: "Sin documentos compartidos" }),
    ).rejects.toBeInstanceOf(AccessDenied);
  });

  it("con libro compartido decide de forma independiente por mandante", async () => {
    const cx = await ctx(s.users.adminX.id);
    await setCompanyBookSharing(cx, s.rels.relAX.id, true);
    const ca = await ctx(s.users.adminA.id);
    await decideHabilitation(ca, { scope: "EMPRESA", subjectId: s.rels.relAX.id, outcome: "NO_HABILITADO", reason: "Faltan documentos del libro" });
    expect((await getCompanyHomologation(ca, s.rels.relAX.id))!.state).toBe("NO_HABILITADO");
    expect((await getCompanyHomologation(cx, s.rels.relBX.id))!.state).toBe("SIN_DECISION");
  });
});
