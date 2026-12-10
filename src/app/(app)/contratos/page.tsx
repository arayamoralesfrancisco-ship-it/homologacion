import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { listContracts } from "@/server/access";
import { contractStatusLabel, formatDate } from "@/components/labels";

export default async function ContratosPage() {
  const { ctx } = await requireAccess();
  const contracts = await listContracts(ctx);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Faenas y servicios</h1>
      {contracts.length === 0 ? (
        <p className="text-slate-600">
          Todavía no hay contratos asociados a tu empresa.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {contracts.map((c) => (
            <li key={c.id}>
              <Link
                href={`/contratos/${c.id}`}
                className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-slate-50"
              >
                <div>
                  <div className="font-medium">{c.title}</div>
                  <div className="text-sm text-slate-500">
                    {c.code} · {c.mandante.legalName} →{" "}
                    {c.contratista.legalName}
                  </div>
                </div>
                <div className="text-right text-sm">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1">
                    {contractStatusLabel[c.status]}
                  </span>
                  <div className="mt-1 text-slate-500">
                    {formatDate(c.startDate)} – {formatDate(c.endDate)}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
