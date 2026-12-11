import { getProfessional, readProfessionalPhoto, saveProfessionalProfile } from "@/server/professional";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { AccessDenied, getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { ValidationError } from "@/server/company";
import { MAX_REGISTRATIONS_PER_IP_HOUR, registerAccount } from "@/server/registration";
import { renderTemplate } from "@/server/templates";
import { draftDocx } from "@/server/draft-docx";
import { DbStorage } from "@/server/storage";
import {
  GENERABLE,
  MAX_DOCUMENTS_PER_REQUEST,
  type RequestedDocument,
  MISSING,
  approveDocument,
  askClient,
  attachSignedFile,
  detectSignedType,
  clientReply,
  addDocument,
  closeRequest,
  getRequestForClient,
  listDelivered,
  readDelivered,
  saveDocumentContent,
  submitRequest,
  teamInbox,
  MAX_REQUESTS_PER_DAY,
} from "@/server/service";
import { buildScenario, PASSWORD } from "./fixtures";
import { DOCUMENTOS, GRUPOS, buscarDocumentos, grupoDe } from "@/lib/documentos";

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
  const submit = async (documents: RequestedDocument[] = [{ code: "DL-02" }, { code: "DL-05" }, { code: "PTS-02" }]) =>
    submitRequest(await ctx(s.users.adminX.id), {
      organizationId: s.orgs.contratistaX.id,
      documents,
      answers: { faena: "Obra Norte", contratante: "Mandante A" },
      profile: PROFILE,
    });
  const status = async (id: string) => (await db.serviceRequest.findUniqueOrThrow({ where: { id } })).status;

  it("envía solo los documentos que eligió el cliente, con sus datos, y avisa a cliente y equipo", async () => {
    const id = await submit([{ code: "DL-05" }, { code: "PTS-02" }, { code: "AM", title: "Plan de izaje de la grúa" }, { code: "DL-05" }]);
    const docs = await db.serviceDocument.findMany({ where: { requestId: id }, include: { versions: true }, orderBy: { code: "asc" } });
    expect(docs.map((d) => [d.code, d.title])).toEqual([
      ["AM", "Plan de izaje de la grúa"],
      ["DL-05", "Matriz IPER (identificación de peligros y evaluación de riesgos)"],
      ["PTS-02", "Procedimiento de trabajo en altura"],
    ]);
    expect(docs.every((d) => d.reviewerRole === "PREVENCIONISTA")).toBe(true);
    expect((await db.serviceRequest.findUniqueOrThrow({ where: { id } })).need).toBe("Solicitud de 3 documentos");
    expect(docs.find((d) => d.code === "DL-05")!.requirementVersionId).not.toBeNull(); // del catálogo
    const altura = docs.find((d) => d.code === "PTS-02")!.versions[0].content;
    expect(altura).toContain("PROCEDIMIENTO DE TRABAJO EN ALTURA");
    expect(altura).toContain("Contratista X");
    expect(altura).toContain("Obra Norte");
    expect(altura).toContain(MISSING); // lo que falta queda marcado, no se inventa
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, kind: "SOLICITUD" } })).toBe(1);
    expect(await db.notification.count({ where: { userId: prevencionista.id, kind: "EQUIPO" } })).toBe(1);

    // Nada que pedir, un documento que no existe, un nombre vacío o demasiados: se rechaza.
    await expect(submit([])).rejects.toThrow("al menos un documento");
    await expect(submit([{ code: "XX-99" }])).rejects.toThrow("Elige");
    await expect(submit([{ code: "AM", title: "ab" }])).rejects.toThrow("nombre");
    await expect(submit(Array.from({ length: MAX_DOCUMENTS_PER_REQUEST + 1 }, (_, i) => ({ code: "AM", title: `Documento ${i}` })))).rejects.toThrow("hasta");
  });

  it("la barra de búsqueda encuentra por nombre y sinónimos, sin importar tildes", () => {
    const titles = (q: string) => buscarDocumentos(q, 50).map((d) => d.title);
    expect(titles("matriz")).toEqual(expect.arrayContaining(["Matriz IPER (identificación de peligros y evaluación de riesgos)", "Matriz de riesgos por cargo", "Matriz de requisitos legales"]));
    expect(titles("procedimiento de trabajo seguro")).toEqual(expect.arrayContaining(["Procedimiento de Trabajo Seguro (PTS) general", "Procedimiento de Trabajo Seguro (PTS) específico de una tarea", "Procedimiento de trabajo en altura", "Procedimiento de manejo manual de cargas"]));
    expect(titles("pts altura")).toEqual(["Procedimiento de trabajo en altura"]);
    expect(titles("RIOHS")).toContain("Reglamento Interno de Orden, Higiene y Seguridad (RIOHS)");
    expect(titles("irl")).toContain("IRL por cargo (Información de Riesgos Laborales)");
    expect(titles("politica")).toContain("Política de Seguridad y Salud en el Trabajo");
    expect(titles("  ")).toEqual([]);
    // Cada documento de la lista tiene código único y, si usa una plantilla del catálogo, el equipo la elabora.
    expect(new Set(DOCUMENTOS.map((d) => d.code)).size).toBe(DOCUMENTOS.length);
    for (const d of DOCUMENTOS) if (d.code.startsWith("DL-") || d.base) expect(GENERABLE[d.base ?? d.code]).toBe("PREVENCIONISTA");
    // El checklist muestra las dos hojas del Excel de homologación y luego los demás documentos.
    expect(grupoDe("CI-09")).toBe("ingreso");
    expect(grupoDe("DL-02")).toBe("legales");
    expect(grupoDe("PTS-01")).toBe("otros");
    for (const g of GRUPOS) expect(DOCUMENTOS.some((d) => grupoDe(d.code) === g.id)).toBe(true);
  });

  it("el equipo agrega documentos o cierra la solicitud; preguntar tras entregar no la deja abierta", async () => {
    const second = await submit([{ code: "DL-02" }]);
    const pc = await ctx(prevencionista.id);
    const cx = await ctx(s.users.adminX.id);

    // Agregar: solo el equipo, solo documentos de la lista o a medida, sin repetir.
    await expect(addDocument(cx, second, "DL-05")).rejects.toThrow(AccessDenied);
    await expect(addDocument(pc, second, "XX-99")).rejects.toThrow("Elige");
    const docId = await addDocument(pc, second, "DL-05");
    await expect(addDocument(pc, second, "DL-05")).rejects.toThrow("ya está");
    expect((await db.serviceDocumentVersion.findFirstOrThrow({ where: { documentId: docId } })).content).toContain("Contratista X");

    // No se cierra con documentos pendientes; al entregar el último, se cierra sola.
    await expect(closeRequest(pc, second, "Listo, ya tienes todo.")).rejects.toThrow("Quedan 2");
    for (const d of await db.serviceDocument.findMany({ where: { requestId: second } })) {
      await attachSignedFile(pc, d.id, new File([Buffer.from("%PDF-1.7 firmado")], "f.pdf"));
      await approveDocument(pc, d.id);
    }
    expect(await status(second)).toBe("ENTREGADA");

    // Preguntar después de entregar: cuando el cliente responde, vuelve a «entregada».
    await askClient(pc, second, "¿Necesitas algo más para esta obra?");
    await clientReply(cx, second, "No, gracias.");
    expect(await status(second)).toBe("ENTREGADA");

    // Documentos de homologación y a medida: cualquier documento que valide el prevencionista.
    const ast = await addDocument(pc, second, "HP-01");
    expect(await status(second)).toBe("EN_ELABORACION"); // tenía todo entregado: vuelve a estar en curso
    expect(await db.serviceDocument.findUniqueOrThrow({ where: { id: ast } })).toMatchObject({ title: "Análisis Seguro de Trabajo (AST) por tarea", requirementVersionId: null });
    await expect(addDocument(pc, second, "AM", "x")).rejects.toThrow("nombre");
    const custom = await addDocument(pc, second, "AM", "AST para trabajo en altura en techumbre");
    await addDocument(pc, second, "AM", "Plan de izaje de la grúa");
    await expect(addDocument(pc, second, "AM", "ast para trabajo en altura en techumbre ")).rejects.toThrow("ya está");
    expect((await db.serviceDocumentVersion.findFirstOrThrow({ where: { documentId: custom } })).content).toContain("AST PARA TRABAJO EN ALTURA");
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, title: { startsWith: "Estamos preparando" } } })).toBe(4);

    // Cerrar una solicitud sin documentos (p. ej. antiguas): solo el equipo, con un mensaje que el cliente ve.
    const empty = (await db.serviceRequest.create({ data: { organizationId: s.orgs.contratistaX.id, createdById: s.users.adminX.id, need: "Consulta", answers: {} } })).id;
    await expect(closeRequest(cx, empty, "Ya tienes todo.")).rejects.toThrow(AccessDenied);
    await expect(closeRequest(pc, empty, "x")).rejects.toBeInstanceOf(ValidationError);
    await closeRequest(pc, empty, "Ya tienes todos tus documentos en «Mis documentos».");
    expect(await status(empty)).toBe("ENTREGADA");
    expect((await getRequestForClient(cx, empty))!.messages.map((m) => m.text)).toEqual(["Ya tienes todos tus documentos en «Mis documentos»."]);
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, title: "Tu solicitud está cerrada" } })).toBe(1);
    await expect(closeRequest(pc, empty, "Otra vez cerrada.")).rejects.toThrow("ya está cerrada");
  });

  it("limita las solicitudes diarias de una empresa", async () => {
    for (let i = 0; i < MAX_REQUESTS_PER_DAY; i++) await submit();
    await expect(submit()).rejects.toThrow("varias solicitudes hoy");
  });

  it("una empresa no ve solicitudes de otra; solo el equipo ve la bandeja", async () => {
    const id = await submit();
    expect(await getRequestForClient(await ctx(s.users.adminY.id), id)).toBeNull();
    await expect(teamInbox(await ctx(s.users.adminX.id))).rejects.toThrow(AccessDenied);
    await expect(
      submitRequest(await ctx(s.users.adminY.id), { organizationId: s.orgs.contratistaX.id, documents: [{ code: "DL-02" }], answers: {}, profile: {} }),
    ).rejects.toThrow(AccessDenied);
  });

  it("el profesional adjunta su documento firmado (Word o PDF) y el cliente descarga ese archivo, nunca el borrador", async () => {
    const id = await submit();
    const doc = await db.serviceDocument.findFirstOrThrow({ where: { requestId: id, reviewerRole: "PREVENCIONISTA" }, include: { versions: true } });
    const pc = await ctx(prevencionista.id);
    const pdf = new File([Buffer.from("%PDF-1.7 firmado por Paula, registro SEREMI 123")], "firmado.pdf");
    const docx = new File([Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from("....word/document.xml....")])], "firmado.docx");

    // Sin archivo firmado no se entrega; el rol equivocado no adjunta; un archivo disfrazado se rechaza.
    await expect(approveDocument(pc, doc.id)).rejects.toThrow("Adjunta primero");
    await expect(attachSignedFile(await ctx(abogado.id), doc.id, pdf)).rejects.toThrow("prevencionista");
    await expect(attachSignedFile(pc, doc.id, new File([Buffer.from("MZ ejecutable")], "x.pdf"))).rejects.toThrow("Formato no aceptado");
    await expect(attachSignedFile(await ctx(s.users.adminX.id), doc.id, pdf)).rejects.toThrow(AccessDenied);

    expect(await attachSignedFile(pc, doc.id, pdf)).toBe(1);
    await approveDocument(pc, doc.id);
    const after = await db.serviceDocument.findUniqueOrThrow({ where: { id: doc.id } });
    expect(after).toMatchObject({ status: "ENTREGADO", approvedById: prevencionista.id, deliveredFileNumber: 1, mimeType: "application/pdf" });
    await expect(approveDocument(pc, doc.id)).rejects.toThrow("ya está entregado");

    // El cliente lo ve en su expediente y descarga exactamente el archivo firmado; otra empresa no.
    const cx = await ctx(s.users.adminX.id);
    expect((await listDelivered(cx)).map((d) => d.id)).toEqual([doc.id]);
    expect((await readDelivered(cx, doc.id, null))!.data.toString()).toContain("registro SEREMI 123");
    expect(await readDelivered(await ctx(s.users.adminY.id), doc.id, null)).toBeNull();
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, title: "Tu documento está listo" } })).toBe(1);

    // Versión nueva en Word: el cliente pasa a descargarla y recibe aviso; la anterior queda en el historial.
    expect(await attachSignedFile(pc, doc.id, docx)).toBe(2);
    expect((await readDelivered(cx, doc.id, null))!.mimeType).toBe("application/pdf"); // aún no se entrega
    await approveDocument(pc, doc.id);
    const file = (await readDelivered(cx, doc.id, null))!;
    expect(file).toMatchObject({ mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fileName: `${doc.code}-firmado-2.docx` });
    expect(await db.notification.count({ where: { userId: s.users.adminX.id, title: "Tu documento fue actualizado" } })).toBe(1);
    expect(await db.serviceDocumentFile.count({ where: { documentId: doc.id } })).toBe(2);
    await expect(db.serviceDocumentFile.deleteMany({ where: { documentId: doc.id } })).rejects.toThrow();

    // El borrador sigue siendo del equipo y se puede seguir corrigiendo.
    expect(await saveDocumentContent(pc, doc.id, doc.versions[0].content + "\nNota")).toBe(2);
  });

  it("por ahora todos los documentos los firma el prevencionista habilitado", () => {
    expect(new Set(Object.values(GENERABLE))).toEqual(new Set(["PREVENCIONISTA"]));
  });

  it("reconoce PDF, Word, Excel, PowerPoint e imágenes por su contenido", () => {
    expect(detectSignedType(Buffer.from("%PDF-1.4"))?.label).toBe("PDF");
    expect(detectSignedType(Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from("word/document.xml")]))?.label).toBe("Word");
    const zip = (part: string) => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from(part)]);
    const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect(detectSignedType(zip("xl/workbook.xml"))?.ext).toBe("xlsx");
    expect(detectSignedType(zip("ppt/presentation.xml"))?.ext).toBe("pptx");
    expect(detectSignedType(ole, "planilla.XLS")?.ext).toBe("xls");
    expect(detectSignedType(ole, "informe.doc")?.ext).toBe("doc");
    expect(detectSignedType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.ext).toBe("png");
    expect(detectSignedType(zip("cualquier/cosa.txt"))).toBeNull(); // un ZIP cualquiera no pasa
    expect(detectSignedType(Buffer.from("<html><script>"), "x.html")).toBeNull();
    expect(detectSignedType(Buffer.from("hola"))).toBeNull();
  });

  it("los archivos guardados en la base de datos se leen iguales y nunca se sobrescriben ni se borran", async () => {
    const st = new DbStorage();
    await st.put("prueba/a.pdf", Buffer.from("%PDF-1.4 original"), "application/pdf");
    expect((await st.get("prueba/a.pdf")).toString()).toBe("%PDF-1.4 original");
    await expect(st.put("prueba/a.pdf", Buffer.from("otro"), "application/pdf")).rejects.toThrow();
    await expect(db.storedFile.deleteMany({})).rejects.toThrow();
    await expect(st.get("no/existe")).rejects.toThrow("no encontrado");
  });

  it("el borrador en Word es un .docx válido con lo pendiente resaltado", async () => {
    const out = await draftDocx("Reglamento", "TÍTULO I\nArtículo 1. Horario: [COMPLETAR: horario] y más.");
    expect(detectSignedType(out)?.label).toBe("Word");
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
    // La mutual aparece por su nombre; si no la sabe, el texto genérico.
    expect(renderTemplate("DL-02", "RIOHS", { ...ctx, mutual: "ACHS" })).toContain("afiliada a ACHS, organismo administrador de la Ley 16.744");
    expect(renderTemplate("DL-02", "RIOHS", ctx)).toContain("afiliada a un organismo administrador del seguro");
    expect(renderTemplate("DL-07", "Emergencias", { ...ctx, mutual: "IST" })).toContain("Carabineros 133 y IST, organismo administrador");
    expect(renderTemplate("DL-02", "RIOHS", ctx)).toContain("Comité Paritario");
    expect(renderTemplate("DL-02", "RIOHS", { ...ctx, dotacion: 5 })).toContain("menos de 10 trabajadores");
    // Mandante: reglamento especial para contratistas y sistema de gestión de la faena (DS 76).
    expect(renderTemplate("DL-28", "Coordinación", { ...ctx, tipo: "Mandante" })).toContain("REGLAMENTO ESPECIAL PARA EMPRESAS CONTRATISTAS");
    expect(renderTemplate("DL-28", "Coordinación", ctx)).not.toContain("REGLAMENTO ESPECIAL PARA EMPRESAS CONTRATISTAS");
    // Comité Paritario y Departamento de Prevención según la dotación.
    expect(renderTemplate("DL-18", "CPHS", ctx)).toContain("le corresponde constituir Comité Paritario");
    expect(renderTemplate("DL-18", "CPHS", { ...ctx, dotacion: 12 })).toContain("Delegado de Seguridad");
    expect(renderTemplate("DL-20", "Depto", { ...ctx, dotacion: 150 })).toContain("le corresponde Departamento de Prevención");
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

describe("Ficha del prevencionista", () => {
  const jpg = (bytes: number[]) => new File([new Uint8Array(bytes)], "foto.jpg", { type: "image/jpeg" });

  it("solo el equipo la edita; acepta solo imágenes reales y la muestra al cliente", async () => {
    await expect(saveProfessionalProfile(await ctx(s.users.adminX.id), { registry: "123", photo: null })).rejects.toThrow(AccessDenied);
    const pc = await ctx(prevencionista.id);
    await expect(saveProfessionalProfile(pc, { registry: "123", photo: jpg([0x25, 0x50, 0x44, 0x46]) })).rejects.toThrow("JPG, PNG o WEBP");
    await saveProfessionalProfile(pc, { registry: " 4567-A ", photo: jpg([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]) });
    const p = await getProfessional();
    expect(p).toMatchObject({ name: "Paula Prevención", registry: "4567-A" });
    expect(p!.photoUrl).toContain(`/api/equipo/foto/${prevencionista.id}`);
    expect((await readProfessionalPhoto(prevencionista.id))?.mime).toBe("image/jpeg");
    expect(await readProfessionalPhoto(s.users.adminX.id)).toBeNull();
  });
});
