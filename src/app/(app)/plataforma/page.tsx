import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { listPlatform } from "@/server/admin";
import { AccessDenied } from "@/server/access";
import { ActionForm } from "@/components/action-form";
import { Field, Select, TextInput } from "@/components/fields";
import { kindLabel, relationshipStatusLabel } from "@/components/labels";
import {
  createOrgAction,
  createRelationshipAction,
  relationshipStatusAction,
} from "../administracion/actions";
import { refundAction } from "../suscripcion/actions";
import { db } from "@/server/db";
import { DemoBanner } from "@/components/demo-banner";
import { formatDate } from "@/components/labels";

export default async function PlataformaPage() {
  const { ctx } = await requireAccess();
  let data;
  try {
    data = await listPlatform(ctx);
  } catch (e) {
    if (e instanceof AccessDenied) notFound();
    throw e;
  }
  const payments = await db.paymentTransaction.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      subscription: {
        include: {
          payer: { select: { legalName: true } },
          subscriber: { select: { legalName: true } },
        },
      },
    },
  });
  const events = await db.paymentEvent.findMany({
    orderBy: { receivedAt: "desc" },
    take: 20,
  });
  const mandantes = data.orgs.filter((o) => o.kind === "MANDANTE");
  const contratistas = data.orgs.filter((o) => o.kind === "CONTRATISTA");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">
          Administración de la plataforma
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/plataforma/levantamientos"
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white"
          >
            Levantamientos de prevención
          </Link>
          <Link
            href="/plataforma/catalogo"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            Cambios del catálogo
          </Link>
          <Link
            href="/administracion/auditoria"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            Auditoría de toda la plataforma
          </Link>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <header className="border-b border-slate-200 px-5 py-3">
          <h2 className="font-semibold">Empresas · {data.orgs.length}</h2>
        </header>
        <ul className="divide-y divide-slate-100">
          {data.orgs.map((o) => (
            <li
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
            >
              <span>
                <span className="font-medium">{o.legalName}</span>
                <span className="text-slate-500">
                  {" "}
                  · RUT {o.rut} · {kindLabel[o.kind]} · {o._count.members}{" "}
                  personas
                </span>
              </span>
              <Link
                href={`/administracion?org=${o.id}`}
                className="text-blue-700 underline"
              >
                Personas e invitaciones
              </Link>
            </li>
          ))}
        </ul>
        <ActionForm
          action={createOrgAction}
          submitLabel="Crear empresa"
          className="grid gap-3 border-t border-slate-200 p-5 sm:grid-cols-3"
        >
          <Field label="Tipo">
            <Select name="kind" required defaultValue="CONTRATISTA">
              <option value="MANDANTE">Mandante</option>
              <option value="CONTRATISTA">Contratista</option>
            </Select>
          </Field>
          <Field label="Razón social">
            <TextInput name="legalName" required />
          </Field>
          <Field label="RUT">
            <TextInput name="rut" required placeholder="76.123.456-7" />
          </Field>
        </ActionForm>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white">
        <header className="border-b border-slate-200 px-5 py-3">
          <h2 className="font-semibold">
            Vínculos mandante–contratista · {data.relationships.length}
          </h2>
        </header>
        <ul className="divide-y divide-slate-100">
          {data.relationships.map((r) => (
            <li
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
            >
              <span>
                {r.mandante.legalName} → {r.contratista.legalName} ·{" "}
                <strong>{relationshipStatusLabel[r.status]}</strong>
              </span>
              <ActionForm
                action={relationshipStatusAction}
                submitLabel="Cambiar"
                className="flex items-center gap-2"
              >
                <input type="hidden" name="relationshipId" value={r.id} />
                <Select name="status" defaultValue={r.status}>
                  <option value="ACTIVA">Activa</option>
                  <option value="SUSPENDIDA">Suspendida</option>
                  <option value="TERMINADA">Terminada</option>
                </Select>
              </ActionForm>
            </li>
          ))}
        </ul>
        <ActionForm
          action={createRelationshipAction}
          submitLabel="Vincular"
          className="grid gap-3 border-t border-slate-200 p-5 sm:grid-cols-2"
        >
          <Field label="Mandante">
            <Select name="mandanteId" required defaultValue="">
              <option value="" disabled>
                Elige…
              </option>
              {mandantes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.legalName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Contratista">
            <Select name="contratistaId" required defaultValue="">
              <option value="" disabled>
                Elige…
              </option>
              {contratistas.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.legalName}
                </option>
              ))}
            </Select>
          </Field>
        </ActionForm>
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Cobros y conciliación</h2>
        <DemoBanner />
        <ul className="divide-y divide-slate-100 text-sm">
          {payments.map((t) => (
            <li
              key={t.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <span>
                {formatDate(t.createdAt)} · $
                {t.amountClp.toLocaleString("es-CL")} · {t.status} · paga{" "}
                {t.subscription.payer.legalName} →{" "}
                {t.subscription.subscriber.legalName}
              </span>
              {t.status === "PAGADO" && (
                <ActionForm
                  action={refundAction}
                  submitLabel="Reembolsar (demo)"
                  className="flex items-center gap-2"
                >
                  <input type="hidden" name="txId" value={t.id} />
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-600">
            Últimas notificaciones del proveedor ({events.length})
          </summary>
          <ul className="mt-2 space-y-1 text-slate-600">
            {events.map((e) => (
              <li key={e.id}>
                {formatDate(e.receivedAt)} · {e.type} · firma{" "}
                {e.signatureValid ? "válida" : "INVÁLIDA"} · {e.result}
              </li>
            ))}
          </ul>
        </details>
      </section>
    </div>
  );
}
