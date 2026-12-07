import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { listContracts, listCounterparties, listSites } from "@/server/access";
import { kindLabel, roleLabel } from "@/components/labels";

export default async function InicioPage() {
  const { user, ctx } = await requireAccess();
  const [contracts, counterparties, sites] = await Promise.all([
    listContracts(ctx),
    listCounterparties(ctx),
    listSites(ctx),
  ]);
  const firstName = user.name.split(" ")[0];

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-semibold">Hola, {firstName}</h1>
        {ctx.memberships.length === 0 ? (
          <p className="mt-2 text-slate-600">
            Tu cuenta aún no está asociada a ninguna empresa. Pide a un administrador que te agregue.
          </p>
        ) : (
          <p className="mt-1 text-slate-600">
            {ctx.memberships
              .map((m) => `${m.legalName} (${kindLabel[m.kind]} · ${roleLabel[m.role]})`)
              .join(" · ")}
          </p>
        )}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <Tile href="/contratos" label="Contratos" value={contracts.length} />
        <Tile href="/mi-empresa" label="Empresas vinculadas" value={counterparties.length} />
        <Tile href="/mi-empresa" label="Faenas" value={sites.length} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Pendientes</h2>
        <p className="mt-1 text-sm text-slate-600">
          Aquí verás qué documentos faltan, qué vence pronto y qué debes revisar. Llega en las próximas entregas.
        </p>
      </section>
    </div>
  );
}

function Tile({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href} className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-slate-400">
      <div className="text-3xl font-semibold">{value}</div>
      <div className="mt-1 text-sm text-slate-600">{label}</div>
    </Link>
  );
}
