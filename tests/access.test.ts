import { beforeAll, describe, expect, it } from "vitest";
import { getAccessContext, getContract, listMyOrganizations } from "@/server/access";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
const ctxOf = (userId: string) => getAccessContext(userId);

beforeAll(async () => {
  s = await buildScenario();
});

describe("Aislamiento entre empresas", () => {
  it("cada persona ve solo sus propias empresas", async () => {
    expect((await listMyOrganizations(await ctxOf(s.users.adminX.id))).map((o) => o.id)).toEqual([s.orgs.contratistaX.id]);
    expect(await listMyOrganizations(await ctxOf(s.users.sinEmpresa.id))).toEqual([]);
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
