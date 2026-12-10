import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, FilePlus2 } from "lucide-react";
import { requireAccess } from "@/server/auth/current";
import { listRequests } from "@/server/service";
import { formatDate } from "@/components/labels";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/cards";
import { RequestTracker } from "@/components/ui/request-tracker";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Todo lo que he pedido · Homologa Prevención" };

export default async function SolicitudesPage() {
  const { ctx } = await requireAccess();
  const requests = await listRequests(ctx);
  const canCreate = ctx.memberships.some((m) => m.role === "ORG_ADMIN");
  const newButton = canCreate && (
    <Link href="/solicitudes/nueva" className={`${buttonClass.bigGreen} sm:w-auto`}>
      <FilePlus2 className="size-6" aria-hidden /> Pedir documentos
    </Link>
  );

  return (
    <div className="space-y-8">
      <PageHeader title="Todo lo que he pedido" description="Cada solicitud y en qué va." actions={requests.length > 0 && newButton} />
      {requests.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Aún no nos has pedido nada" action={newButton}>
          <p>Cuéntanos qué necesitas, respondes unas preguntas simples y tu prevencionista prepara los documentos que te faltan.</p>
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {requests.map((r) => {
            const ready = r.documents.filter((d) => d.status === "ENTREGADO").length;
            return (
              <li key={r.id}>
                <Link href={`/solicitudes/${r.id}`} className="block space-y-4 rounded-3xl border-2 border-borde bg-white p-5 shadow-sm hover:border-marino/30 sm:p-6">
                  <p className="text-xl font-bold text-marino">
                    «{r.need}» <span className="text-sm font-normal text-slate-500">· {formatDate(r.createdAt)}</span>
                  </p>
                  <RequestTracker status={r.status} ready={ready} total={r.documents.length} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
