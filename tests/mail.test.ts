import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: { to: string; subject: string; html: string }[] = [];
vi.mock("@/server/mail", async (orig) => ({
  ...(await orig<typeof import("@/server/mail")>()),
  sendMail: vi.fn(async (m: { to: string; subject: string; html: string }) => {
    sent.push(m);
    return true;
  }),
}));

import { getAccessContext } from "@/server/access";
import { notifyUsers, setPreference } from "@/server/notifications";
import { buildScenario } from "./fixtures";

let s: Awaited<ReturnType<typeof buildScenario>>;
beforeEach(async () => {
  s = await buildScenario();
  sent.length = 0;
});

describe("Avisos por correo", () => {
  const notice = (dedupKey?: string) => ({ organizationId: s.orgs.contratistaX.id, kind: "SOLICITUD" as const, title: "Tu documento <listo>", body: "Ya puedes descargarlo.", href: "/documentos", dedupKey });

  it("envía el aviso por correo, sin HTML del título, y respeta las preferencias", async () => {
    await setPreference(await getAccessContext(s.users.adminY.id), "SOLICITUD", false);
    await notifyUsers([s.users.adminX.id, s.users.adminY.id], notice());
    expect(sent.map((m) => m.to)).toEqual(["admin@x.cl"]);
    expect(sent[0].html).toContain("Tu documento &#60;listo&#62;");
    expect(sent[0].html).toContain("/documentos");
  });

  it("un aviso que no se repite tampoco se reenvía por correo", async () => {
    await notifyUsers([s.users.adminX.id], notice("unico"));
    await notifyUsers([s.users.adminX.id], notice("unico"));
    expect(sent).toHaveLength(1);
  });
});
