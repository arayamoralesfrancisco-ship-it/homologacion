import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inbox } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { teamInbox } from "@/server/service";
import { formatDate, orgTypeLabel } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/cards";
import { StatusPill } from "@/components/ui/status-pill";
import { PushButton } from "@/components/push-button";
import { pushPublicKey } from "@/server/push";
import { roleName, teamRequestStatus } from "./labels";

export const metadata: Metadata = { title: "Bandeja del equipo · Homologa Prevención" };

export default async function EquipoPage() {
  const { ctx } = await requireAccess();
  const data = await teamInbox(ctx).catch((e) => {
    if (e instanceof AccessDenied) notFound();
    throw e;
  });
  const mine = (r: (typeof data.requests)[number]) => r.documents.filter((d) => d.status === "EN_REVISION" && d.reviewerRole === data.role).length;
  const pendingMine = data.requests.reduce((n, r) => n + mine(r), 0);
  const waiting = data.requests.filter((r) => r.status === "INFORMACION_PENDIENTE").length;

  return (
    <div className="space-y-8">
      <PageHeader title="Bandeja del equipo" description={`Tu rol: ${roleName[data.role]}. Aquí ves las solicitudes de los clientes y los documentos que te toca revisar.`} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl bg-marino p-6 text-white">
          <p className="tabular text-6xl font-extrabold text-esmeralda">{pendingMine}</p>
          <p className="mt-1 text-xl font-bold">documentos esperan tu revisión</p>
        </div>
        <div className="rounded-3xl bg-ambar p-6 text-marino">
          <p className="tabular text-6xl font-extrabold">{waiting}</p>
          <p className="mt-1 text-xl font-bold">solicitudes esperan respuesta del cliente</p>
        </div>
      </div>
      <PushButton publicKey={pushPublicKey()} />
      {data.requests.length === 0 ? (
        <EmptyState icon={Inbox} title="Aún no hay solicitudes">
          <p>Cuando un cliente envíe una solicitud, aparecerá aquí y te llegará un aviso.</p>
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {data.requests.map((r) => {
            const st = teamRequestStatus[r.status];
            const n = mine(r);
            return (
              <li key={r.id}>
                <Link href={`/equipo/solicitudes/${r.id}`} className="flex flex-col gap-3 rounded-3xl border-2 border-borde bg-white p-5 hover:border-marino/30 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="text-lg font-bold text-marino">
                      {r.organization.legalName} <span className="font-normal text-slate-500">· {orgTypeLabel(r.organization)}</span>
                    </p>
                    <p className="text-slate-600">«{r.need}»</p>
                    <p className="mt-1 text-sm text-slate-500">{formatDate(r.createdAt)} · {r.documents.length} documentos</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {n > 0 && <span className="tabular rounded-full bg-marino px-3 py-1 text-sm font-bold text-white">{n} para ti</span>}
                    <StatusPill tone={st.tone}>{st.label}</StatusPill>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
