import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import {
  listCatalogSources,
  listMandanteRequirements,
  listMasterCatalog,
} from "@/server/catalog/service";
import { MandanteRequirements } from "./mandante-requirements";
import { formatDate } from "@/components/labels";

const levelLabel = {
  EMPRESA: "Empresa",
  TRABAJADOR: "Trabajador",
  ASIGNACION: "Asignación",
  CONTRATO: "Contrato",
  FAENA: "Faena",
} as const;

export default async function RequisitosPage() {
  const { ctx } = await requireAccess();
  const [catalog, { sources, notes, lastImport }, own] = await Promise.all([
    listMasterCatalog(),
    listCatalogSources(),
    listMandanteRequirements(ctx),
  ]);
  const groups = [
    {
      title: "Checklist de ingreso del trabajador",
      items: catalog.filter((r) => r.code.startsWith("CI-")),
    },
    {
      title: "Libro de documentos legales de la empresa",
      items: catalog.filter((r) => r.code.startsWith("DL-")),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Requisitos</h1>
          <p className="mt-1 text-sm text-slate-600">
            Catálogo base importado del checklist legal. El texto es el
            original; la regla explica cuándo se exige.
          </p>
        </div>
        <Link
          href="/requisitos/simulador"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Probar las reglas
        </Link>
      </div>

      <MandanteRequirements data={own} />

      {catalog.length === 0 && (
        <p className="text-slate-600">
          Todavía no se ha importado el catálogo.
        </p>
      )}

      {groups.map((g) =>
        g.items.length ? (
          <section
            key={g.title}
            className="rounded-2xl border border-slate-200 bg-white"
          >
            <h2 className="border-b border-slate-200 px-5 py-3 font-semibold">
              {g.title}{" "}
              <span className="font-normal text-slate-500">
                · {g.items.length}
              </span>
            </h2>
            <ul className="divide-y divide-slate-100">
              {g.items.map((r) => (
                <li key={r.id} className="space-y-1 px-5 py-3">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-xs text-slate-500">
                      {r.code}
                    </span>
                    <span className="font-medium">
                      {r.current.originalText}
                    </span>
                  </div>
                  <div className="text-sm text-slate-600">
                    {levelLabel[r.level]} · {r.current.ruleExplanation}
                  </div>
                  {(r.current.expectedEvidence || r.current.legalReference) && (
                    <div className="text-sm text-slate-500">
                      {r.current.expectedEvidence && (
                        <>Respaldo: {r.current.expectedEvidence}. </>
                      )}
                      {r.current.legalReference && (
                        <>Referencia: {r.current.legalReference}.</>
                      )}
                    </div>
                  )}
                  {r.current.needsProfessionalReview && (
                    <div className="text-xs text-amber-700">
                      Pendiente de revisión profesional: {r.current.reviewNote}
                    </div>
                  )}
                  <div className="text-xs text-slate-400">
                    Origen: hoja «{r.sourceSheet}», fila {r.sourceRow} · versión{" "}
                    {r.current.version}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}

      {(notes.length > 0 || sources.length > 0) && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
          <h2 className="font-semibold">Criterios de uso y fuentes</h2>
          {notes.map((n) => (
            <p key={n.id}>
              <span className="font-medium">{n.label}:</span> {n.text}
            </p>
          ))}
          <ul className="list-disc pl-5">
            {sources.map((s) => (
              <li key={s.id}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 underline"
                >
                  {s.title}
                </a>{" "}
                <span className="text-slate-500">
                  (consultada al {formatDate(s.consultedAt)})
                </span>
              </li>
            ))}
          </ul>
          {lastImport && (
            <p className="text-xs text-slate-400">
              Archivo: {lastImport.fileName} · huella{" "}
              {lastImport.sha256.slice(0, 12)}… · importado el{" "}
              {formatDate(lastImport.createdAt)}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
