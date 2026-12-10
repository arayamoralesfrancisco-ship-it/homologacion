import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { isAdmin, requireAccess } from "@/server/auth/current";
import { unreadCount } from "@/server/notifications";
import { kindLabel } from "@/components/labels";
import { Logo } from "@/components/ui/logo";
import { logoutAction } from "../login/actions";
import { MobileNav, SideNav, type NavFlags } from "./nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user, ctx } = await requireAccess();
  const unread = await unreadCount(user.id);
  const flags: NavFlags = {
    isOrgAdmin: ctx.memberships.some((m) => m.role === "ORG_ADMIN"),
    isPlatformAdmin: user.isPlatformAdmin,
    unread,
  };
  const org = ctx.memberships[0];

  return (
    <div className="min-h-dvh bg-fondo lg:pl-64">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Saltar al contenido
      </a>
      <SideNav flags={flags} />

      <header className="sticky top-0 z-20 border-b border-borde bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 lg:px-8">
          <Link href="/" className="lg:hidden" aria-label="Homologa Prevención, ir al inicio">
            <Logo compact />
          </Link>
          {/* Contexto de organización: siempre visible para saber en nombre de quién se trabaja. */}
          <div className="min-w-0 flex-1 text-sm">
            {org ? (
              <p className="truncate">
                <span className="font-medium text-marino">{org.legalName}</span>
                <span className="text-slate-500"> · {kindLabel[org.kind]}</span>
                {ctx.memberships.length > 1 && <span className="text-slate-500"> y {ctx.memberships.length - 1} más</span>}
              </p>
            ) : (
              <p className="text-slate-500">Sin organización asociada</p>
            )}
          </div>
          <Link href="/avisos" className="relative grid size-11 place-items-center rounded-lg text-slate-700 hover:bg-slate-100">
            <Bell className="size-5" aria-hidden />
            <span className="sr-only">Notificaciones{unread > 0 ? `: ${unread} sin leer` : ""}</span>
            {unread > 0 && (
              <span aria-hidden className="tabular absolute top-1.5 right-1.5 min-w-4 rounded-full bg-red-700 px-1 text-center text-[10px] leading-4 font-semibold text-white">
                {unread}
              </span>
            )}
          </Link>
          <Link href="/cuenta" className="hidden min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-slate-700 hover:bg-slate-100 sm:flex">
            <span className="grid size-8 place-items-center rounded-full bg-marino text-xs font-semibold text-white" aria-hidden>
              {initials(user.name)}
            </span>
            <span className="max-w-40 truncate">{user.name}</span>
          </Link>
          <form action={logoutAction} className="hidden lg:block">
            <button className="grid size-11 place-items-center rounded-lg text-slate-700 hover:bg-slate-100">
              <LogOut className="size-5" aria-hidden />
              <span className="sr-only">Salir</span>
            </button>
          </form>
        </div>
        {isAdmin(user, ctx) && !user.mfaEnabledAt && (
          <div className="border-t border-amber-200 bg-amber-50 text-sm text-amber-900">
            <div className="mx-auto max-w-6xl px-4 py-2 lg:px-8">
              Eres administrador: protege tu cuenta con la{" "}
              <Link href="/cuenta" className="font-medium underline">
                verificación en dos pasos
              </Link>
              .
            </div>
          </div>
        )}
      </header>

      <main id="contenido" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 lg:px-8 lg:pb-10">
        {children}
      </main>
      <MobileNav flags={flags} />
    </div>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
