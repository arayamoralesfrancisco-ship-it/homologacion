import { requireAccess } from "@/server/auth/current";
import { listContracts, listSites } from "@/server/access";
import { REPORTS } from "@/server/reports";

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function InformesPage({ searchParams }: PageProps<"/informes">) {
  const { ctx } = await requireAccess();
  const [contracts, sites] = await Promise.all([listContracts(ctx), listSites(ctx)]);
  const sp = await searchParams;
  const contrato = typeof sp.contrato === "string" && contracts.some((c) => c.id === sp.contrato) ? sp.contrato : "";
  const faena = typeof sp.faena === "string" && sites.some((s) => s.id === sp.faena) ? sp.faena : "";
  const desde = isDay(sp.desde) ? sp.desde : "";
  const hasta = isDay(sp.hasta) ? sp.hasta : "";
  const badPeriod = !!desde && !!hasta && desde > hasta;
  const params = new URLSearchParams(Object.entries({ contrato, faena, desde, hasta }).filter(([, v]) => v));
  const q = (formato: string) => `?${new URLSearchParams([["formato", formato], ...params])}`;
  const filtered = params.size > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Informes</h1>
        <p className="text-slate-600">Descarga la información que puedes ver, en PDF, Excel o CSV. Cada descarga queda registrada.</p>
      </div>

      <form className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <label className="block">
          <span className="font-medium text-slate-700">Contrato</span>
          <select name="contrato" defaultValue={contrato} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="">Todos mis contratos</option>
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-medium text-slate-700">Faena</span>
          <select name="faena" defaultValue={faena} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="">Todas las faenas</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.mandante.legalName}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-medium text-slate-700">Desde</span>
          <input type="date" name="desde" defaultValue={desde} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="block">
          <span className="font-medium text-slate-700">Hasta</span>
          <input type="date" name="hasta" defaultValue={hasta} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <button className="rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50">Aplicar filtros</button>
      </form>
      <p className="-mt-3 text-xs text-slate-500">
        El período se aplica a la fecha de asignación (informes de trabajadores) o a la fecha de vencimiento (informe de vencimientos).
      </p>
      {badPeriod && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          La fecha «desde» es posterior a «hasta». Corrígela para descargar.
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {Object.entries(REPORTS).map(([key, r]) => (
          <li key={key} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold">{r.title}</h2>
              <p className="text-sm text-slate-600">{r.description}</p>
              {filtered && key === "homologaciones" && <p className="text-xs text-slate-400">Este informe no usa los filtros.</p>}
            </div>
            {!badPeriod && (
              <div className="flex flex-wrap gap-2 text-sm">
                <a href={`/api/informes/${key}${q("pdf")}`} className="rounded-lg bg-slate-900 px-3 py-1.5 text-white">
                  Descargar PDF
                </a>
                <a href={`/api/informes/${key}${q("xlsx")}`} className="rounded-lg border border-slate-300 px-3 py-1.5">
                  Excel
                </a>
                <a href={`/api/informes/${key}${q("csv")}`} className="rounded-lg border border-slate-300 px-3 py-1.5">
                  CSV
                </a>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
