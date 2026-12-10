import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { AccessDenied, getAccessContext } from "@/server/access";
import { importCatalog } from "@/server/catalog/import";
import { ensureCompanyBook, getChecklist, saveCompanyProfile } from "@/server/company";
import { normalizeRut } from "@/lib/rut";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctx = (id: string) => getAccessContext(id);

beforeEach(async () => {
  s = await buildScenario();
  await importCatalog(readFileSync("docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx"), "c.xlsx");
});

describe("RUT", () => {
  it("valida el dígito verificador y normaliza", () => {
    expect(normalizeRut("12.345.678-5")).toBe("12345678-5");
    expect(normalizeRut("12345678-4")).toBeNull();
    expect(normalizeRut("abc")).toBeNull();
  });
});

describe("Perfil de empresa y libro de documentos", () => {
  it("al completar el perfil se recalcula qué documentos le corresponden", async () => {
    const cx = await ctx(s.users.adminX.id);
    const bookId = await ensureCompanyBook(cx, s.orgs.contratistaX.id);
    let book = await getChecklist(cx, bookId);
    const code = (c: typeof book, k: string) => c!.items.find((i) => i.requirementVersion.requirement.code === k)!;
    expect(code(book, "DL-10").applicability).toBe("REVISION");
    expect(code(book, "DL-28").applicability).toBe("APLICA"); // tiene vínculos con mandantes

    await saveCompanyProfile(cx, s.orgs.contratistaX.id, { dotacion: 40, entregaEpp: true, usaSustanciasQuimicas: true, agentesRiesgo: [], agentesRiesgoDeclarados: true });
    book = await getChecklist(cx, bookId);
    expect(code(book, "DL-10").applicability).toBe("APLICA");
    expect(code(book, "DL-27").applicability).toBe("NO_APLICA");
    expect(code(book, "DL-29").applicability).toBe("APLICA");
  });

  it("solo el administrador edita el perfil, y nadie ve el libro de otra empresa", async () => {
    await expect(saveCompanyProfile(await ctx(s.users.adminA.id), s.orgs.contratistaX.id, { dotacion: 1 })).rejects.toBeInstanceOf(AccessDenied);
    const bookId = await ensureCompanyBook(await ctx(s.users.adminX.id), s.orgs.contratistaX.id);
    expect(await getChecklist(await ctx(s.users.adminY.id), bookId)).toBeNull();
    await expect(ensureCompanyBook(await ctx(s.users.adminY.id), s.orgs.contratistaX.id)).rejects.toBeInstanceOf(AccessDenied);
  });
});
