import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { getPreferences, listNotifications } from "@/server/notifications";
import { ActionForm } from "@/components/action-form";
import { formatDate } from "@/components/labels";
import { PushButton } from "@/components/push-button";
import { pushPublicKey } from "@/server/push";
import { markAllReadAction, preferencesAction } from "./actions";

export default async function AvisosPage() {
  const { ctx } = await requireAccess();
  const [items, prefs] = await Promise.all([
    listNotifications(ctx),
    getPreferences(ctx),
  ]);
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold text-marino sm:text-4xl">Notificaciones</h1>
        {unread > 0 && (
          <form action={markAllReadAction}>
            <button className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
              Marcar todos como leídos
            </button>
          </form>
        )}
      </div>

      <PushButton publicKey={pushPublicKey()} />

      <section className="rounded-2xl border border-slate-200 bg-white">
        {items.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-600">No tienes avisos.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((n) => (
              <li
                key={n.id}
                className={`px-5 py-3 text-sm ${n.readAt ? "text-slate-500" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className={n.readAt ? "" : "font-semibold"}>
                    {!n.readAt && <span className="sr-only">Sin leer: </span>}
                    {!n.readAt && (
                      <span aria-hidden className="mr-1 text-red-600">
                        ●
                      </span>
                    )}
                    {n.href ? (
                      <Link href={n.href} className="underline">
                        {n.title}
                      </Link>
                    ) : (
                      n.title
                    )}
                  </span>
                  <span className="text-xs text-slate-400">
                    {formatDate(n.createdAt)}
                  </span>
                </div>
                {n.body && <p className="mt-1 text-slate-600">{n.body}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        id="preferencias"
        className="rounded-2xl border border-slate-200 bg-white p-5"
      >
        <h2 className="font-semibold">Qué avisos quieres recibir</h2>
        <p className="mt-1 text-sm text-slate-500">
          Por ahora los avisos se muestran solo dentro de la aplicación.
        </p>
        <ActionForm
          action={preferencesAction}
          submitLabel="Guardar preferencias"
          className="mt-4 space-y-2"
        >
          {prefs.map((p) => (
            <label key={p.kind} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name={p.kind}
                defaultChecked={p.enabled}
                className="h-4 w-4"
              />
              {p.label}
            </label>
          ))}
        </ActionForm>
      </section>
    </div>
  );
}
