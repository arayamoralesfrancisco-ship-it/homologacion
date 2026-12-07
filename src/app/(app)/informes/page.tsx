import { requireAccess } from "@/server/auth/current";
import { listContracts } from "@/server/access";
import { REPORTS } from "@/server/reports";

export default async function InformesPage({
  searchParams,
}: PageProps<"/informes">) {
  const { ctx } = await requireAccess();
  const contracts = await listContracts(ctx);
  const sp = await searchParams;
  const contrato =
    typeof sp.contrato === "string" &&
    contracts.some((c) => c.id === sp.contrato)
      ? sp.contrato
      : "";
  const q = (formato: string) =>
    `?formato=${formato}${contrato ? `&contrato=${contrato}` : ""}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Informes</h1>
        <p className="text-slate-600">
          Descarga la información que puedes ver, en Excel o CSV. Cada descarga
          queda registrada.
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
        <label className="block">
          <span className="font-medium text-slate-700">Contrato</span>
          <select
            name="contrato"
            defaultValue={contrato}
            className="mt-1 block rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">Todos mis contratos</option>
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </select>
        </label>
        <button className="rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50">
          Aplicar
        </button>
      </form>

      <ul className="grid gap-4 sm:grid-cols-2">
        {Object.entries(REPORTS).map(([key, r]) => (
          <li
            key={key}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div>
              <h2 className="font-semibold">{r.title}</h2>
              <p className="text-sm text-slate-600">{r.description}</p>
              {contrato && key === "homologaciones" && (
                <p className="text-xs text-slate-400">
                  Este informe no se filtra por contrato.
                </p>
              )}
            </div>
            <div className="flex gap-2 text-sm">
              <a
                href={`/api/informes/${key}${q("xlsx")}`}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-white"
              >
                Descargar Excel
              </a>
              <a
                href={`/api/informes/${key}${q("csv")}`}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              >
                Descargar CSV
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
