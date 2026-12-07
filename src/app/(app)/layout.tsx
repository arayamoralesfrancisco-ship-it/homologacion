import Link from "next/link";
import { isAdmin, requireAccess } from "@/server/auth/current";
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
          <Nav />
        </div>
      </header>
      {isAdmin(user, ctx) && !user.mfaEnabledAt && (
        <div className="bg-amber-50 text-sm text-amber-900">
          <div className="mx-auto max-w-5xl px-4 py-2">
            Eres administrador: protege tu cuenta con la{" "}
            <Link href="/cuenta" className="underline">
              verificación en dos pasos
            </Link>
            .
          </div>
        </div>
      )}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-4 px-4 py-4 text-sm text-slate-500">
          <Link href="/requisitos" className="hover:underline">
            Catálogo de requisitos
          </Link>
          <Link href="/avisos#preferencias" className="hover:underline">
            Preferencias de avisos
          </Link>
          <Link href="/cuenta" className="hover:underline">
            Mi cuenta y seguridad
          </Link>
          {ctx.memberships.some((m) => m.role === "ORG_ADMIN") && (
            <Link href="/administracion" className="hover:underline">
              Administración
            </Link>
          )}
          {ctx.memberships.some((m) => m.role === "ORG_ADMIN") && (
            <Link href="/suscripcion" className="hover:underline">
              Suscripción y pagos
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
