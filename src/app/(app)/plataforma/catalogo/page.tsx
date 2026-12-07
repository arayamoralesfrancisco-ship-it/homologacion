import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { listCatalogDrafts } from "@/server/catalog/service";
import { ActionForm } from "@/components/action-form";
import { Field, Select } from "@/components/fields";
import { formatDate } from "@/components/labels";
import { catalogDraftAction } from "../../administracion/actions";

function Diff({ label, before, after }: { label: string; before?: string | null; after?: string | null }) {
  if ((before ?? "") === (after ?? "")) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div className="rounded-lg bg-red-50 p-2 text-red-950">
        <div className="text-xs font-medium">{label} · antes</div>
        {before || <em>(nuevo requisito)</em>}
      </div>
      <div className="rounded-lg bg-emerald-50 p-2 text-emerald-950">
        <div className="text-xs font-medium">{label} · propuesto</div>
        {after || <em>(vacío)</em>}
      </div>
    </div>
  );
}

export default async function CatalogoPage() {
  const { ctx } = await requireAccess();
  let runs;
  try {
    runs = await listCatalogDrafts(ctx);
  } catch (e) {
    if (e instanceof AccessDenied) notFound();
    throw e;
  }
  return (
    <div className="space-y-6">
      <Link href="/plataforma" className="text-sm text-slate-500 hover:underline">
        ← Administración de la plataforma
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Cambios del catálogo</h1>
        <p className="text-slate-600">
          Cuando se carga una planilla con cambios, quedan en borrador hasta que
          alguien los revise aquí. Verifica cada cambio contra su fuente legal
          antes de aprobar. Las listas ya creadas no cambian; solo las nuevas
          asignaciones usarán la versión aprobada.
        </p>
      </div>
      {runs.length === 0 && (
        <p className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          No hay cambios esperando revisión.
        </p>
      )}
      {runs.map((r) => (
        <section key={r.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">
            {r.fileName} <span className="font-normal text-slate-500">· cargada el {formatDate(r.createdAt)} · {r.versions.length} requisitos cambiados</span>
          </h2>
          <ul className="space-y-4 text-sm">
            {r.versions.map((v) => (
              <li key={v.id} className="space-y-2">
                <div className="font-medium">{v.requirement.code} · versión {v.version}</div>
                <Diff label="Texto" before={v.previous?.originalText} after={v.originalText} />
                <Diff label="Evidencia esperada" before={v.previous?.expectedEvidence} after={v.expectedEvidence} />
                <Diff label="Referencia legal" before={v.previous?.legalReference} after={v.legalReference} />
              </li>
            ))}
          </ul>
          <ActionForm action={catalogDraftAction} submitLabel="Registrar decisión" className="space-y-3 border-t border-slate-200 pt-4">
            <input type="hidden" name="importRunId" value={r.id} />
            <Field label="Decisión">
              <Select name="decision" defaultValue="aprobar">
                <option value="aprobar">Aprobar todos los cambios de esta planilla</option>
                <option value="descartar">Descartar esta planilla</option>
              </Select>
            </Field>
            <Field label="Nota (obligatoria): quién validó y con qué fuente">
              <textarea name="note" required minLength={10} rows={2} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </Field>
          </ActionForm>
        </section>
      ))}
    </div>
  );
}
