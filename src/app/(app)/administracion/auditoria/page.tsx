import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { listAudit } from "@/server/admin";
import { AccessDenied } from "@/server/access";
import { notFound } from "next/navigation";
import { auditActionLabel } from "@/components/labels";

const fmt = new Intl.DateTimeFormat("es-CL", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "America/Santiago",
});

export default async function AuditoriaPage({
  searchParams,
}: PageProps<"/administracion/auditoria">) {
  const { ctx } = await requireAccess();
  const sp = await searchParams;
  const org = typeof sp.org === "string" ? sp.org : undefined;
  const page = Number(sp.pagina) || 1;
  let data;
  try {
    data = await listAudit(ctx, { organizationId: org, page });
  } catch (e) {
    if (e instanceof AccessDenied) notFound();
    throw e;
  }
  const qs = (p: number) => `?${org ? `org=${org}&` : ""}pagina=${p}`;

  return (
    <div className="space-y-6">
      <Link
        href={org ? `/administracion?org=${org}` : "/administracion"}
        className="text-sm text-slate-500 hover:underline"
      >
        ← Administración
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">Registro de auditoría</h1>
        <p className="text-sm text-slate-600">
          Quién hizo qué y cuándo. Este registro no se puede modificar ni
          borrar. {data.total} eventos.
        </p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Fecha</th>
              <th className="px-4 py-2 font-medium">Persona</th>
              <th className="px-4 py-2 font-medium">Acción</th>
              <th className="px-4 py-2 font-medium">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap px-4 py-2 text-slate-500">
                  {fmt.format(r.createdAt)}
                </td>
                <td className="px-4 py-2">
                  {r.actor ? `${r.actor.name} (${r.actor.email})` : "—"}
                </td>
                <td className="px-4 py-2">
                  {auditActionLabel[r.action] ?? r.action}
                </td>
                <td className="max-w-md px-4 py-2 text-xs break-words text-slate-500">
                  {r.metadata ? (
                    <code>{JSON.stringify(r.metadata)}</code>
                  ) : r.entityType ? (
                    `${r.entityType}`
                  ) : (
                    ""
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between text-sm">
        {data.page > 1 ? (
          <Link href={qs(data.page - 1)} className="underline">
            ← Más recientes
          </Link>
        ) : (
          <span />
        )}
        <span className="text-slate-500">
          Página {data.page} de {data.pages}
        </span>
        {data.page < data.pages ? (
          <Link href={qs(data.page + 1)} className="underline">
            Más antiguos →
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}
