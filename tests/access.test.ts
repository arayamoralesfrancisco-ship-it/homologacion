import { beforeAll, describe, expect, it } from "vitest";
import { AccessDenied, createContract, getAccessContext, getContract, listContracts, listCounterparties, listSites } from "@/server/access";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctxOf = (userId: string) => getAccessContext(userId);
const codes = (rows: { code: string }[]) => rows.map((r) => r.code).sort();
const names = (rows: { name: string }[]) => rows.map((r) => r.name).sort();

beforeAll(async () => {
  s = await buildScenario();
});

describe("Aislamiento de contratos", () => {
  it("la mandante A ve solo sus contratos (no el de su contratista con la mandante B)", async () => {
    expect(codes(await listContracts(await ctxOf(s.users.adminA.id)))).toEqual(["AX-1", "AY-1"]);
  });

  it("la mandante B ve solo su contrato", async () => {
    expect(codes(await listContracts(await ctxOf(s.users.adminB.id)))).toEqual(["BX-1"]);
  });

  it("la contratista X ve sus contratos con ambas mandantes", async () => {
    expect(codes(await listContracts(await ctxOf(s.users.adminX.id)))).toEqual(["AX-1", "BX-1"]);
  });

  it("la contratista Y no ve contratos de la contratista X", async () => {
    expect(codes(await listContracts(await ctxOf(s.users.adminY.id)))).toEqual(["AY-1"]);
  });

  it("una persona sin empresa no ve nada", async () => {
    const ctx = await ctxOf(s.users.sinEmpresa.id);
    expect(await listContracts(ctx)).toEqual([]);
    expect(await listSites(ctx)).toEqual([]);
    expect(await listCounterparties(ctx)).toEqual([]);
  });
});

describe("Acceso directo por identificador", () => {
  it("la mandante B no puede abrir el contrato A-X aunque conozca su id", async () => {
    expect(await getContract(await ctxOf(s.users.adminB.id), s.contracts.contractAX.id)).toBeNull();
  });

  it("la contratista Y no puede abrir el contrato A-X", async () => {
    expect(await getContract(await ctxOf(s.users.adminY.id), s.contracts.contractAX.id)).toBeNull();
  });

  it("la contratista X sí puede abrir su contrato A-X", async () => {
    const c = await getContract(await ctxOf(s.users.adminX.id), s.contracts.contractAX.id);
    expect(c?.code).toBe("AX-1");
  });

  it("un id inválido se trata como inexistente", async () => {
    expect(await getContract(await ctxOf(s.users.adminA.id), "no-es-un-id")).toBeNull();
  });
});

describe("Faenas y contrapartes", () => {
  it("la mandante A ve sus faenas y no las de B", async () => {
    expect(names(await listSites(await ctxOf(s.users.adminA.id)))).toEqual(["Faena A1", "Faena A2"]);
  });

  it("la contratista X ve solo las faenas de sus contratos", async () => {
    expect(names(await listSites(await ctxOf(s.users.adminX.id)))).toEqual(["Faena A1", "Faena B1"]);
  });

  it("la contratista Y no ve la faena A1 (es de un contrato de X)", async () => {
    expect(names(await listSites(await ctxOf(s.users.adminY.id)))).toEqual(["Faena A2"]);
  });

  it("la mandante B no ve que la contratista Y existe", async () => {
    const cps = await listCounterparties(await ctxOf(s.users.adminB.id));
    expect(cps.map((c) => c.organization.legalName)).toEqual(["Contratista X"]);
  });

  it("la contratista X ve a sus dos mandantes", async () => {
    const cps = await listCounterparties(await ctxOf(s.users.adminX.id));
    expect(cps.map((c) => c.organization.legalName).sort()).toEqual(["Mandante A", "Mandante B"]);
  });
});

describe("Creación de contratos", () => {
  it("el administrador de la mandante A puede crear un contrato con su contratista y sus faenas", async () => {
    const ctx = await ctxOf(s.users.adminA.id);
    const c = await createContract(ctx, {
      mandanteId: s.orgs.mandanteA.id,
      contratistaId: s.orgs.contratistaY.id,
      code: "AY-2",
      title: "Nuevo",
      siteIds: [s.sites.siteA1.id],
    });
    expect((await getContract(ctx, c.id))?.code).toBe("AY-2");
    expect(await getContract(await ctxOf(s.users.adminX.id), c.id)).toBeNull();
  });

  it("un evaluador (no administrador) no puede crear contratos", async () => {
    await expect(
      createContract(await ctxOf(s.users.evaluadorA.id), { mandanteId: s.orgs.mandanteA.id, contratistaId: s.orgs.contratistaX.id, code: "Z", title: "Z" }),
    ).rejects.toBeInstanceOf(AccessDenied);
  });

  it("la mandante B no puede crear contratos a nombre de la mandante A", async () => {
    await expect(
      createContract(await ctxOf(s.users.adminB.id), { mandanteId: s.orgs.mandanteA.id, contratistaId: s.orgs.contratistaX.id, code: "Z", title: "Z" }),
    ).rejects.toBeInstanceOf(AccessDenied);
  });

  it("no se puede crear un contrato con una contratista no vinculada", async () => {
    await expect(
      createContract(await ctxOf(s.users.adminB.id), { mandanteId: s.orgs.mandanteB.id, contratistaId: s.orgs.contratistaY.id, code: "Z", title: "Z" }),
    ).rejects.toBeInstanceOf(AccessDenied);
  });

  it("no se puede asociar una faena de otra mandante", async () => {
    await expect(
      createContract(await ctxOf(s.users.adminA.id), {
        mandanteId: s.orgs.mandanteA.id,
        contratistaId: s.orgs.contratistaX.id,
        code: "AX-9",
        title: "Z",
        siteIds: [s.sites.siteB1.id],
      }),
    ).rejects.toBeInstanceOf(AccessDenied);
  });

  it("una contratista no puede crear contratos", async () => {
    await expect(
      createContract(await ctxOf(s.users.adminX.id), { mandanteId: s.orgs.contratistaX.id, contratistaId: s.orgs.contratistaY.id, code: "Z", title: "Z" }),
    ).rejects.toBeInstanceOf(AccessDenied);
  });
});
