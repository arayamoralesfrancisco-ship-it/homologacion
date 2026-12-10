import type { Metadata } from "next";
import Link from "next/link";
import { PLANS, type PlanCode } from "@/server/billing";
import { DemoBanner } from "@/components/demo-banner";

export const metadata: Metadata = { title: "Precios · Homologa Prevención" };

const clp = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(
    n,
  );
const audience = {
  CONTRATISTA: "Para empresas contratistas",
  MANDANTE: "Para empresas mandantes",
} as const;

export default function PreciosPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Precios</h1>
      <DemoBanner />
      <ul className="grid gap-4 sm:grid-cols-3">
        {(Object.keys(PLANS) as PlanCode[]).map((code) => {
          const p = PLANS[code];
          return (
            <li
              key={code}
              className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <p className="text-xs font-medium text-slate-500">
                {audience[p.audience]}
              </p>
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <p className="text-2xl font-semibold">
                {clp(p.priceClp)}{" "}
                <span className="text-sm font-normal text-slate-500">
                  al mes
                </span>
              </p>
              <p className="text-sm text-slate-600">{p.description}</p>
            </li>
          );
        })}
      </ul>
      <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-700">
        <h2 className="text-lg font-semibold text-slate-900">Condiciones</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Precios en pesos chilenos (CLP), por mes. Son de ejemplo: antes de
            cobrar se indicará si incluyen IVA.
          </li>
          <li>
            Una mandante puede pagar el servicio de una contratista; nunca se
            cobra dos veces la misma suscripción.
          </li>
          <li>
            Cancelas cuando quieras desde «Suscripción y pagos»; el servicio
            sigue hasta el fin del período pagado y no se renueva.
          </li>
          <li>
            El estado de pago no cambia la revisión de documentos, la
            homologación ni la habilitación.
          </li>
          <li>
            La política de reembolsos se definirá antes de activar los cobros
            reales.
          </li>
        </ul>
        <p>
          Más información en los{" "}
          <Link href="/terminos" className="underline">
            términos
          </Link>{" "}
          y la{" "}
          <Link href="/privacidad" className="underline">
            política de privacidad
          </Link>
          .
        </p>
      </section>
    </>
  );
}
