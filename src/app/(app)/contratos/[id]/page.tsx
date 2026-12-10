import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getContract } from "@/server/access";
import { contractStatusLabel, formatDate } from "@/components/labels";

export default async function ContratoPage({
  params,
}: PageProps<"/contratos/[id]">) {
  const { id } = await params;
  const { ctx } = await requireAccess();
  const contract = await getContract(ctx, id);
  if (!contract) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/contratos"
        className="text-sm text-slate-500 hover:underline"
      >
        ← Faenas y servicios
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{contract.title}</h1>
        <p className="text-slate-500">{contract.code}</p>
      </div>
      <dl className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <Item label="Mandante" value={contract.mandante.legalName} />
        <Item label="Contratista" value={contract.contratista.legalName} />
        <Item label="Estado" value={contractStatusLabel[contract.status]} />
        <Item
          label="Vigencia"
          value={`${formatDate(contract.startDate)} – ${formatDate(contract.endDate)}`}
        />
      </dl>
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Faenas</h2>
        {contract.sites.length === 0 ? (
          <p className="mt-1 text-sm text-slate-600">
            Este contrato aún no tiene faenas asociadas.
          </p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {contract.sites.map(({ site }) => (
              <li key={site.id}>
                {site.name}
                <span className="text-slate-500">
                  {" "}
                  · {[site.commune, site.region].filter(Boolean).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
