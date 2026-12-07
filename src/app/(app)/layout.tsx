import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { unreadCount } from "@/server/notifications";
import { logoutAction } from "../login/actions";
import { Nav } from "./nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user, ctx } = await requireAccess();
  const unread = await unreadCount(user.id);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="font-semibold">
            Homologación
          </Link>
          <div className="flex items-center gap-2 text-sm">
            <Link
              href="/avisos"
              className="rounded-lg px-3 py-1.5 text-slate-700 hover:bg-slate-100"
            >
              <span aria-hidden>🔔</span> Avisos
              {unread > 0 && (
                <span className="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-semibold text-white">
                  {unread}
                  <span className="sr-only"> sin leer</span>
                </span>
              )}
            </Link>
            <Link
              href="/cuenta"
              className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100"
            >
              <span className="hidden sm:inline">{user.name}</span>
              <span className="sm:hidden">Mi cuenta</span>
            </Link>
            <form action={logoutAction}>
              <button className="rounded-lg px-3 py-1.5 text-slate-600 hover:bg-slate-100">
                Salir
              </button>
            </form>
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-3">
          <Nav
            contratista={ctx.memberships.some((m) => m.kind === "CONTRATISTA")}
            mandante={ctx.memberships.some((m) => m.kind === "MANDANTE")}
          />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-4 px-4 py-4 text-sm text-slate-500">
          {ctx.memberships.some((m) => m.kind === "MANDANTE") && (
            <Link href="/requisitos" className="hover:underline">
              Requisitos que pido
            </Link>
          )}
          <Link href="/informes" className="hover:underline">
            Descargar informes
          </Link>
          <Link href="/cuenta" className="hover:underline">
            Mi cuenta
          </Link>
          {ctx.memberships.some((m) => m.role === "ORG_ADMIN") && (
            <Link href="/administracion" className="hover:underline">
              Usuarios de mi empresa
            </Link>
          )}
          <Link href="/terminos" className="hover:underline">
            Términos
          </Link>
          <Link href="/privacidad" className="hover:underline">
            Privacidad
          </Link>
          {user.isPlatformAdmin && (
            <Link href="/plataforma" className="hover:underline">
              Plataforma
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}
