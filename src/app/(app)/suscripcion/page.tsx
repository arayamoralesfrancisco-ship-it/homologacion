import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import {
  getBillingView,
  PLANS,
  subscriptionState,
  type PlanCode,
} from "@/server/billing";
import { db } from "@/server/db";
import { ActionForm } from "@/components/action-form";
import { Field, Select } from "@/components/fields";
import { DemoBanner } from "@/components/demo-banner";
import { formatDate } from "@/components/labels";
import { cancelAction, checkoutAction } from "./actions";

const clp = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(
    n,
  );
const stateLabel = {
  PAGO_PENDIENTE: "Pago pendiente",
  ACTIVA: "Activa",
  PAGO_FALLIDO: "Pago rechazado",
  CANCELADA: "Cancelada",
  VENCIDA: "Período terminado: renueva",
} as const;
const payLabel = {
  PENDIENTE: "Pendiente",
  PAGADO: "Pagado",
  RECHAZADO: "Rechazado",
  REEMBOLSADO: "Reembolsado",
} as const;

export default async function SuscripcionPage({
  searchParams,
}: PageProps<"/suscripcion">) {
  const { ctx } = await requireAccess();
  const view = await getBillingView(ctx);
  if (!view) notFound();
  const cobroId = (await searchParams).cobro;
  const cobro =
    typeof cobroId === "string" && /^[0-9a-f-]{36}$/i.test(cobroId)
      ? view.subscriptions
          .flatMap((s) => s.transactions)
          .find((t) => t.id === cobroId)
      : undefined;
  const kinds = Object.fromEntries(
    (
      await db.organization.findMany({
        where: { id: { in: view.adminOrgs.map((m) => m.organizationId) } },
        select: { id: true, kind: true },
      })
    ).map((o) => [o.id, o.kind]),
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Suscripción y pagos</h1>
      <DemoBanner />
      {cobro && (
        <p
          role="status"
          className={`rounded-xl p-4 text-sm ${cobro.status === "PAGADO" ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}
        >
          {cobro.status === "PAGADO"
            ? "✓ Pago confirmado por el proveedor. Tu suscripción está activa."
            : cobro.status === "PENDIENTE"
              ? "Aún no recibimos la confirmación del proveedor."
              : "✕ El pago fue rechazado. Puedes intentarlo de nuevo."}
        </p>
      )}

      {view.adminOrgs.map((org) => {
        const subs = view.subscriptions.filter(
          (s) =>
            s.subscriberOrgId === org.organizationId ||
            s.payerOrgId === org.organizationId,
        );
        const own = subs.find(
          (s) =>
            s.subscriberOrgId === org.organizationId &&
            s.status !== "CANCELADA",
        );
        const plans = (Object.keys(PLANS) as PlanCode[]).filter(
          (p) => PLANS[p].audience === kinds[org.organizationId],
        );
        const sponsor = view.sponsorable.filter(
          (r) => r.mandanteId === org.organizationId,
        );
        return (
          <section
            key={org.organizationId}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-lg font-semibold">{org.legalName}</h2>

            {subs.length === 0 ? (
              <p className="text-sm text-slate-600">Sin suscripciones.</p>
            ) : (
              <ul className="space-y-3">
                {subs.map((s) => {
                  const st = subscriptionState(s);
                  return (
                    <li
                      key={s.id}
                      className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">
                          {PLANS[s.planCode as PlanCode]?.name ?? s.planCode} ·{" "}
                          {s.subscriber.legalName}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium">
                          {stateLabel[st]}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Paga: {s.payer.legalName}
                        {s.currentPeriodEnd && (
                          <> · Vigente hasta {formatDate(s.currentPeriodEnd)}</>
                        )}
                        {s.cancelAtPeriodEnd && " · Cancelada: no se renovará"}
                      </div>
                      {s.transactions.length > 0 && (
                        <details>
                          <summary className="cursor-pointer text-slate-600">
                            Historial de cobros ({s.transactions.length})
                          </summary>
                          <ul className="mt-2 space-y-1 text-slate-600">
                            {s.transactions.map((t) => (
                              <li key={t.id}>
                                {formatDate(t.createdAt)} · {clp(t.amountClp)} ·{" "}
                                {payLabel[t.status]} · período{" "}
                                {formatDate(t.periodStart)}–
                                {formatDate(t.periodEnd)}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      {st !== "CANCELADA" && !s.cancelAtPeriodEnd && (
                        <ActionForm
                          action={cancelAction}
                          submitLabel="Cancelar suscripción"
                          className="flex items-center gap-2"
                        >
                          <input
                            type="hidden"
                            name="subscriptionId"
                            value={s.id}
                          />
                        </ActionForm>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {plans.length > 0 &&
              (!own ||
                ["PAGO_PENDIENTE", "PAGO_FALLIDO", "VENCIDA"].includes(
                  subscriptionState(own),
                )) && (
                <ActionForm
                  action={checkoutAction}
                  submitLabel="Ir a pagar (demo)"
                  className="space-y-3 rounded-xl bg-slate-50 p-4"
                >
                  <h3 className="font-medium">
                    {own ? "Completar o renovar el pago" : "Contratar un plan"}
                  </h3>
                  <input
                    type="hidden"
                    name="payerOrgId"
                    value={org.organizationId}
                  />
                  <input
                    type="hidden"
                    name="subscriberOrgId"
                    value={org.organizationId}
                  />
                  <Field label="Plan">
                    <Select
                      name="planCode"
                      defaultValue={own?.planCode ?? plans[0]}
                    >
                      {plans.map((p) => (
                        <option key={p} value={p}>
                          {PLANS[p].name} · {clp(PLANS[p].priceClp)} al mes —{" "}
                          {PLANS[p].description}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </ActionForm>
              )}

            {sponsor.length > 0 && (
              <ActionForm
                action={checkoutAction}
                submitLabel="Ir a pagar (demo)"
                className="space-y-3 rounded-xl bg-slate-50 p-4"
              >
                <h3 className="font-medium">
                  Pagar el servicio de una contratista
                </h3>
                <p className="text-sm text-slate-500">
                  Tu empresa paga y la contratista recibe el servicio. Si ya
                  tiene una suscripción, no se cobra dos veces.
                </p>
                <input
                  type="hidden"
                  name="payerOrgId"
                  value={org.organizationId}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Contratista">
                    <Select name="subscriberOrgId">
                      {sponsor.map((r) => (
                        <option key={r.contratista.id} value={r.contratista.id}>
                          {r.contratista.legalName}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Plan">
                    <Select name="planCode">
                      {(Object.keys(PLANS) as PlanCode[])
                        .filter((p) => PLANS[p].audience === "CONTRATISTA")
                        .map((p) => (
                          <option key={p} value={p}>
                            {PLANS[p].name} · {clp(PLANS[p].priceClp)} al mes
                          </option>
                        ))}
                    </Select>
                  </Field>
                </div>
              </ActionForm>
            )}
          </section>
        );
      })}
    </div>
  );
}
