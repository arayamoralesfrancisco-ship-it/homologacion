import { describe, expect, it } from "vitest";
import { evaluateRule, type EvalEnv, type Parameter, type Rule } from "@/server/catalog/engine";

const env = (facts: EvalEnv["facts"] = {}, params: Parameter[] = []): EvalEnv => ({
  facts,
  parameters: new Map(params.map((p) => [p.key, p])),
});

describe("Motor de aplicabilidad", () => {
  it("«siempre» aplica", () => {
    expect(evaluateRule({ tipo: "siempre" }, env()).outcome).toBe("APLICA");
  });

  it("si falta el dato, el resultado es REVISION y nunca NO_APLICA", () => {
    const rules: Rule[] = [
      { tipo: "hecho", hecho: "asignacion.requiereEpp", siFalso: "NO_APLICA" },
      { tipo: "igual", hecho: "trabajador.vinculo", valor: "CONTRATO_TRABAJO", siDistinto: "NO_APLICA" },
      { tipo: "umbral", hecho: "empresa.dotacion", parametro: "p" },
      { tipo: "depende", codigo: "X" },
    ];
    for (const r of rules) {
      const res = evaluateRule(r, env({}, [{ key: "p", label: "p", value: 10, confirmed: true }]));
      expect(res.outcome).toBe("REVISION");
      expect(res.explanation.length).toBeGreaterThan(5);
    }
  });

  it("hecho verdadero aplica y falso no aplica, con explicación", () => {
    const r: Rule = { tipo: "hecho", hecho: "asignacion.requiereEpp", siFalso: "NO_APLICA" };
    expect(evaluateRule(r, env({ asignacion: { requiereEpp: true } })).outcome).toBe("APLICA");
    const no = evaluateRule(r, env({ asignacion: { requiereEpp: false } }));
    expect(no.outcome).toBe("NO_APLICA");
    expect(no.explanation).toContain("elementos de protección personal");
  });

  it("listas: con elementos aplica y vacía no aplica", () => {
    const r: Rule = { tipo: "hecho", hecho: "asignacion.tareasCriticas", siFalso: "NO_APLICA" };
    const yes = evaluateRule(r, env({ asignacion: { tareasCriticas: ["altura"] } }));
    expect(yes.outcome).toBe("APLICA");
    expect(yes.explanation).toContain("altura");
    expect(evaluateRule(r, env({ asignacion: { tareasCriticas: [] } })).outcome).toBe("NO_APLICA");
  });

  it("otro tipo de vínculo queda en revisión (no se descarta)", () => {
    const r: Rule = { tipo: "igual", hecho: "trabajador.vinculo", valor: "CONTRATO_TRABAJO", siDistinto: "REVISION" };
    expect(evaluateRule(r, env({ trabajador: { vinculo: "HONORARIOS" } })).outcome).toBe("REVISION");
    expect(evaluateRule(r, env({ trabajador: { vinculo: "CONTRATO_TRABAJO" } })).outcome).toBe("APLICA");
  });

  it("un umbral sin confirmar queda en revisión aunque se conozca la dotación", () => {
    const r: Rule = { tipo: "umbral", hecho: "empresa.dotacion", parametro: "u" };
    const p = { key: "u", label: "umbral", value: null, confirmed: false };
    expect(evaluateRule(r, env({ empresa: { dotacion: 500 } }, [p])).outcome).toBe("REVISION");
    expect(evaluateRule(r, env({ empresa: { dotacion: 500 } }, [{ ...p, value: 100, confirmed: false }])).outcome).toBe("REVISION");
  });

  it("un umbral confirmado decide con la dotación", () => {
    const r: Rule = { tipo: "umbral", hecho: "empresa.dotacion", parametro: "u" };
    const p = { key: "u", label: "umbral", value: 26, confirmed: true };
    expect(evaluateRule(r, env({ empresa: { dotacion: 26 } }, [p])).outcome).toBe("APLICA");
    expect(evaluateRule(r, env({ empresa: { dotacion: 25 } }, [p])).outcome).toBe("NO_APLICA");
  });

  it("los requisitos por evento solo se exigen cuando el evento ocurre", () => {
    const r: Rule = { tipo: "evento", evento: "CAMBIO_TAREA", descripcion: "un cambio de tarea" };
    expect(evaluateRule(r, env()).outcome).toBe("NO_APLICA");
    expect(evaluateRule(r, env({ eventos: ["CAMBIO_TAREA"] })).outcome).toBe("APLICA");
  });
});
