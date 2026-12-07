import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { getCheckout, PLANS, type PlanCode } from "@/server/billing";
import { DemoBanner } from "@/components/demo-banner";
import { formatDate } from "@/components/labels";
import { simulateAction } from "../../actions";

const clp = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(
    n,
  );

export default async function PagoDemoPage({
  params,
}: PageProps<"/suscripcion/pago-demo/[id]">) {
  const { id } = await params;
  const { ctx } = await requireAccess();
  const tx = await getCheckout(ctx, id);
  if (!tx) notFound();
  const plan = PLANS[tx.subscription.planCode as PlanCode];
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-2xl font-semibold">Pasarela de pago simulada</h1>
      <DemoBanner />
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <div className="text-3xl font-semibold">{clp(tx.amountClp)}</div>
        <div>{plan?.name}</div>
        <div className="text-slate-600">
          Recibe el servicio: {tx.subscription.subscriber.legalName} · Paga:{" "}
          {tx.subscription.payer.legalName}
        </div>
        <div className="text-slate-600">
          Período: {formatDate(tx.periodStart)} – {formatDate(tx.periodEnd)}
        </div>
      </section>
      {tx.status === "PENDIENTE" ? (
        <form action={simulateAction} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="txId" value={tx.id} />
          <button
            name="result"
            value="approved"
            className="rounded-lg bg-emerald-700 px-4 py-3 font-medium text-white"
          >
            Simular pago aprobado
          </button>
          <button
            name="result"
            value="rejected"
            className="rounded-lg border border-red-300 px-4 py-3 font-medium text-red-800"
          >
            Simular pago rechazado
          </button>
        </form>
      ) : (
        <p className="text-sm text-slate-600">Este cobro ya fue procesado.</p>
      )}
      <p className="text-xs text-slate-500">
        Al presionar un botón, el simulador envía al servidor una notificación
        firmada, como lo haría un proveedor real. El servidor la verifica antes
        de cambiar el estado.
      </p>
    </div>
  );
}
