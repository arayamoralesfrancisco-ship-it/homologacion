import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { ValidationError } from "@/server/workers";
import { MAX_REGISTRATIONS_PER_IP_HOUR, registerAccount } from "@/server/registration";
import { renderTemplate } from "@/server/templates";
import {
  GENERABLE,
  MISSING,
  approveDocument,
  askClient,
  clientReply,
  getRequestForClient,
  listDelivered,
  readDelivered,
  saveDocumentContent,
  submitRequest,
  teamInbox,
} from "@/server/service";
import { buildScenario, PASSWORD } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);
let prevencionista: { id: string };
let abogado: { id: string };

const reg = (over: Partial<Parameters<typeof registerAccount>[0]> = {}) =>
  registerAccount({ type: "subcontratista", name: "Juan Pérez", email: "juan@sub.cl", password: PASSWORD, legalName: "Sub Demo SpA", rut: "11.111.111-1", ...over }, "10.0.0.1");

const PROFILE = { economicActivity: "Montaje eléctrico", dotacion: 12, tieneTrabajadores: true, entregaEpp: true, usaSustanciasQuimicas: false };

beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(readFileSync("docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx"), "c.xlsx");
  prevencionista = await db.user.create({ data: { email: "prev@homologa.cl", name: "Paula Prevención", passwordHash: "x", professionalRole: "PREVENCIONISTA" } });
  abogado = await db.user.create({ data: { email: "abog@homologa.cl", name: "Andrés Abogado", passwordHash: "x", professionalRole: "ABOGADO" } });
});

describe("Registro", () => {
  it("crea empresa, persona y la deja como administradora; la subcontratista opera como contratista", async () => {
    const { userId, organizationId } = await reg();
    const org = await db.organization.findUniqueOrThrow({ where: { id: organizationId } });
    expect(org).toMatchObject({ kind: "CONTRATISTA", isSubcontractor: true, rut: "11111111-1" });
    const c = await ctx(userId);
    expect(c.memberships).toEqual([expect.objectContaining({ organizationId, role: "ORG_ADMIN", isSubcontractor: true })]);
    const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(u.passwordHash).not.toContain(PASSWORD);
    // El equipo recibe el aviso de cliente nuevo.
    expect(await db.notification.count({ where: { userId: prevencionista.id, kind: "EQUIPO" } })).toBe(1);
  });

  it("mandante queda como mandante", async () => {
    const { organizationId } = await reg({ type: "mandante" });
    expect((await db.organization.findUniqueOrThrow({ where: { id: organizationId } })).kind).toBe("MANDANTE");
  });

  it("rechaza RUT inválido, correo o empresa repetidos y contraseñas débiles", async () => {
    await expect(reg({ rut: "11.111.111-2" })).rejects.toThrow(ValidationError);
    await expect(reg({ password: "corta" })).rejects.toThrow(ValidationError);
    await reg();
    await expect(reg({ rut: "22.222.222-2" })).rejects.toThrow("Ya existe una cuenta");
    await expect(reg({ email: "otra@sub.cl" })).rejects.toThrow("ya está registrada");
  });

  it("frena registros masivos desde una misma conexión", async () => {
    for (let i = 0; i < MAX_REGISTRATIONS_PER_IP_HOUR; i++) {
      const body = String(10_000_000 + i);
      await reg({ email: `u${i}@x.cl`, rut: `${body}-${dv(body)}` });
    }
    await expect(reg({ email: "ultimo@x.cl", rut: `15000000-${dv("15000000")}` })).rejects.toThrow("demasiadas cuentas");
  });
});

describe("Solicitud, propuesta de documentos y aprobación", () => {
  const submit = async () =>
    submitRequest(await ctx(s.users.adminX.id), {
      organizationId: s.orgs.contratistaX.id,
      need: "Voy a comenzar trabajos en una obra y me pidieron documentos de prevención.",
      answers: { faena: "Obra Norte", contratante: "Mandante A" },
      profile: PROFILE,
    });

  it("genera borradores solo de documentos que el equipo elabora y avisa a cliente y equipo", async () => {
    const id = await submit();
    const docs = await db.serviceDocument.findMany({ where: { requestId: id }, include: { versions: true } });
    expect(docs.length).toBeGreaterThan(0);
    expect(docs.every((d) => GENERABLE[d.code] === d.reviewerRole)).toBe(true);
    expect(docs.some((d) => d.code === "DL-24")).toBe(false); // liquidaciones: no las elabora el equipo
    const v = docs[0].versions[0];
    expect(v.content).toContain("Contratista X");
    expect(v.content).toContain("Obra Norte");
    expect(v.content).toContain(MISSING); // lo que falta queda marcado, no se inventa
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, kind: "SOLICITUD" } })).toBe(1);
    expect(await db.notification.count({ where: { userId: prevencionista.id, kind: "EQUIPO" } })).toBe(1);
  });

  it("una empresa no ve solicitudes de otra; solo el equipo ve la bandeja", async () => {
    const id = await submit();
    expect(await getRequestForClient(await ctx(s.users.adminY.id), id)).toBeNull();
    await expect(teamInbox(await ctx(s.users.adminX.id))).rejects.toThrow(AccessDenied);
    await expect(
      submitRequest(await ctx(s.users.adminY.id), { organizationId: s.orgs.contratistaX.id, need: "Quiero documentos de otra empresa", answers: {}, profile: {} }),
    ).rejects.toThrow(AccessDenied);
  });

  it("no se aprueba con partes por completar, ni con el rol equivocado; al aprobar se entrega con huella", async () => {
    const id = await submit();
    const doc = await db.serviceDocument.findFirstOrThrow({ where: { requestId: id, reviewerRole: "PREVENCIONISTA" }, include: { versions: true } });
    const pc = await ctx(prevencionista.id);
    await expect(approveDocument(pc, doc.id)).rejects.toThrow("COMPLETAR");
    const done = doc.versions[0].content.replaceAll(MISSING, "Completado por el profesional [");
    expect(await saveDocumentContent(pc, doc.id, done)).toBe(2);
    await expect(approveDocument(await ctx(abogado.id), doc.id)).rejects.toThrow("prevencionista");
    await approveDocument(pc, doc.id);

    const after = await db.serviceDocument.findUniqueOrThrow({ where: { id: doc.id } });
    expect(after).toMatchObject({ status: "ENTREGADO", approvedById: prevencionista.id, approvedVersion: 2 });
    // El cliente lo ve en su expediente y lo descarga; otra empresa no.
    const cx = await ctx(s.users.adminX.id);
    expect((await listDelivered(cx)).map((d) => d.id)).toEqual([doc.id]);
    const file = await readDelivered(cx, doc.id, null);
    expect(file!.data.subarray(0, 4).toString()).toBe("%PDF");
    expect(await readDelivered(await ctx(s.users.adminY.id), doc.id, null)).toBeNull();
    // Entregado: ya no se edita, y la versión anterior sigue intacta.
    await expect(saveDocumentContent(pc, doc.id, done + " cambio")).rejects.toThrow(ValidationError);
    expect(await db.serviceDocumentVersion.count({ where: { documentId: doc.id } })).toBe(2);
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, title: "Tu documento está listo" } })).toBe(1);
  });

  it("el historial de versiones no se puede modificar", async () => {
    const id = await submit();
    const v = await db.serviceDocumentVersion.findFirstOrThrow({ where: { document: { requestId: id } } });
    await expect(db.serviceDocumentVersion.update({ where: { id: v.id }, data: { content: "alterado" } })).rejects.toThrow();
  });

  it("el equipo pide información, el cliente responde y vuelve a elaboración", async () => {
    const id = await submit();
    await askClient(await ctx(prevencionista.id), id, "¿Cuántos trabajadores irán a la obra?");
    expect((await db.serviceRequest.findUniqueOrThrow({ where: { id } })).status).toBe("INFORMACION_PENDIENTE");
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, title: { contains: "falta información" } } })).toBe(1);
    await clientReply(await ctx(s.users.adminX.id), id, "Irán 8 trabajadores.");
    expect((await db.serviceRequest.findUniqueOrThrow({ where: { id } })).status).toBe("EN_ELABORACION");
    expect(await db.notification.count({ where: { userId: prevencionista.id, title: { contains: "respondió" } } })).toBe(1);
    await expect(clientReply(await ctx(s.users.adminY.id), id, "intruso")).rejects.toThrow(AccessDenied);
  });
});

function dv(body: string) {
  let sum = 0;
  let f = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * f;
    f = f === 7 ? 2 : f + 1;
  }
  const r = 11 - (sum % 11);
  return r === 11 ? "0" : r === 10 ? "K" : String(r);
}

describe("Plantillas según la ley chilena", () => {
  const ctx = {
    empresa: "Andamios del Sur SpA",
    rut: "76.123.456-0",
    tipo: "Subcontratista" as const,
    actividad: "Montaje de andamios",
    dotacion: 30,
    faena: "Planta Norte",
    ubicacion: "Calama",
    contratante: "Montajes SpA",
    tareas: "trabajo en altura",
    epp: false,
    quimicos: true,
    exposiciones: true,
    licencias: false,
    peligrosas: true,
  };

  it("todo documento generable tiene plantilla, con los datos del cliente y solo la firma por completar", () => {
    for (const code of Object.keys(GENERABLE)) {
      const text = renderTemplate(code, "Documento", ctx);
      expect(text, code).not.toBeNull();
      expect(text).toContain("Andamios del Sur SpA");
      expect(text).toContain("MARCO NORMATIVO");
      // Solo el representante legal; el reglamento interno además pide horario y forma de pago.
      expect(text!.split(MISSING).length - 1, code).toBe(code === "DL-02" ? 3 : 1);
    }
  });

  it("adapta el contenido a las respuestas", () => {
    expect(renderTemplate("DL-10", "EPP", ctx)).toContain("hoy no entrega EPP");
    expect(renderTemplate("DL-02", "RIOHS", ctx)).toContain("Comité Paritario");
    expect(renderTemplate("DL-02", "RIOHS", { ...ctx, dotacion: 5 })).toContain("menos de 10 trabajadores");
    expect(renderTemplate("DL-02", "RIOHS", { ...ctx, actividad: null })).toContain(`${MISSING}: actividad`);
    const riohs = renderTemplate("DL-02", "RIOHS", ctx)!;
    expect(riohs).toMatch(/Artículo 1\. /);
    expect(riohs).toContain("LEY 21.643");
    expect(riohs).toContain("trabajo en altura"); // texto del cliente en minúscula dentro de la frase
    expect(riohs).toContain("arnés de seguridad"); // declaró tareas peligrosas
    expect(renderTemplate("DL-02", "RIOHS", { ...ctx, peligrosas: false })).not.toContain("arnés de seguridad");
    expect(renderTemplate("DL-02", "RIOHS", { ...ctx, dotacion: 10 })).not.toContain("COMITÉ PARITARIO");
  });
});
