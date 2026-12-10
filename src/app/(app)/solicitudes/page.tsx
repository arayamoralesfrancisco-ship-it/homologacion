import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, FilePlus2 } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { listRequests } from "@/server/service";
import { formatDate } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/cards";
import { StatusPill } from "@/components/ui/status-pill";
import { buttonClass } from "@/components/ui/button";
import { requestStatus } from "./labels";

export const metadata: Metadata = { title: "Mis solicitudes · Homologa Prevención" };

export default async function SolicitudesPage() {
  const { ctx } = await requireAccess();
  const requests = await listRequests(ctx);
  const canCreate = ctx.memberships.some((m) => m.role === "ORG_ADMIN");
  const newButton = canCreate && (
    <Link href="/solicitudes/nueva" className={`${buttonClass.bigGreen} sm:w-auto`}>
      <FilePlus2 className="size-6" aria-hidden /> Pedir mis documentos
    </Link>
  );

  return (
    <div className="space-y-8">
      <PageHeader title="Mis solicitudes" description="Todo lo que nos has pedido y cómo va cada cosa." actions={requests.length > 0 && newButton} />
      {requests.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Aún no nos has pedido nada" action={newButton}>
          <p>Cuéntanos qué necesitas, respondes unas preguntas simples y nuestro equipo prepara los documentos que te faltan.</p>
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {requests.map((r) => {
            const st = requestStatus[r.status];
            const ready = r.documents.filter((d) => d.status === "ENTREGADO").length;
            return (
              <li key={r.id}>
                <Link href={`/solicitudes/${r.id}`} className="block rounded-3xl border-2 border-borde bg-white p-5 shadow-sm hover:border-marino/30 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusPill tone={st.tone}>{st.label}</StatusPill>
                    <span className="text-sm text-slate-500">{formatDate(r.createdAt)}</span>
                  </div>
                  <p className="mt-3 text-xl font-bold text-marino">«{r.need}»</p>
                  {r.documents.length > 0 && (
                    <p className="mt-2 text-base text-slate-600">
                      <strong className="tabular text-marino">{ready}</strong> de <strong className="tabular text-marino">{r.documents.length}</strong> documentos listos
                    </p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
