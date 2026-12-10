"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Bell,
  Building2,
  CreditCard,
  FilePlus2,
  FolderOpen,
  HardHat,
  House,
  ListChecks,
  LogOut,
  Inbox,
  Menu,
  Settings,
  ShieldCheck,
  UserCircle,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { logoutAction } from "../login/actions";

type Item = { href: string; label: string; short?: string; icon: LucideIcon; also?: string[]; soon?: boolean };
type Group = { title?: string; items: Item[] };
export type NavFlags = { isOrgAdmin: boolean; isPlatformAdmin: boolean; isTeam: boolean; isClient: boolean; isMandante: boolean; unread: number };

const ITEMS = {
  inicio: { href: "/", label: "Inicio", icon: House },
  pedir: { href: "/solicitudes/nueva", label: "Pedir documentos", short: "Pedir", icon: FilePlus2 },
  misDocumentos: { href: "/documentos", label: "Mis documentos", short: "Documentos", icon: FolderOpen, also: ["/solicitudes"] },
  equipo: { href: "/equipo", label: "Bandeja del equipo", short: "Bandeja", icon: Inbox },
  trabajadores: { href: "/trabajadores", label: "Trabajadores", icon: Users, also: ["/asignaciones"] },
  faenas: { href: "/contratos", label: "Faenas y servicios", icon: HardHat, also: ["/homologacion"] },
  cumplimiento: { href: "/pendientes", label: "Control de documentos", short: "Control", icon: ListChecks, also: ["/requisitos"] },
  informes: { href: "/informes", label: "Informes", icon: BarChart3 },
  organizacion: { href: "/mi-empresa", label: "Mi empresa", icon: Building2 },
  avisos: { href: "/avisos", label: "Avisos", icon: Bell },
  perfil: { href: "/cuenta", label: "Mi perfil", icon: UserCircle },
  administracion: { href: "/administracion", label: "Administración", icon: Settings },
  suscripcion: { href: "/suscripcion", label: "Suscripción y pagos", icon: CreditCard },
  plataforma: { href: "/plataforma", label: "Plataforma", icon: ShieldCheck },
} satisfies Record<string, Item>;

function groups(f: NavFlags): Group[] {
  const admin = [
    f.isOrgAdmin && ITEMS.administracion,
    f.isOrgAdmin && ITEMS.suscripcion,
    f.isPlatformAdmin && ITEMS.plataforma,
  ].filter((i): i is Item => !!i);
  // El cliente ve lo esencial: pedir, descargar y sus avisos. El resto queda en «Más herramientas».
  const tools = f.isMandante
    ? [ITEMS.informes, ITEMS.organizacion]
    : [ITEMS.trabajadores, ITEMS.faenas, ITEMS.cumplimiento, ITEMS.informes, ITEMS.organizacion];
  const mandanteMain = f.isMandante ? [{ ...ITEMS.faenas, label: "Faenas y contratistas" }, { ...ITEMS.cumplimiento, label: "Control de contratistas" }] : [];
  return [
    ...(f.isTeam ? [{ title: "Equipo Homologa", items: [ITEMS.equipo] }] : []),
    ...(f.isClient
      ? [
          { items: [ITEMS.inicio, ...(f.isOrgAdmin ? [ITEMS.pedir] : []), ITEMS.misDocumentos, ...mandanteMain, ITEMS.avisos] },
          { title: "Más herramientas", items: tools },
        ]
      : []),
    { title: "Tu cuenta", items: [...(f.isClient ? [] : [ITEMS.avisos]), ITEMS.perfil] },
    ...(admin.length ? [{ title: "Administración", items: admin }] : []),
  ];
}

const mobileTabs = (f: NavFlags): Item[] =>
  f.isClient
    ? [ITEMS.inicio, ...(f.isOrgAdmin ? [ITEMS.pedir] : []), ITEMS.misDocumentos, ITEMS.avisos]
    : [ITEMS.equipo, ITEMS.avisos, ITEMS.perfil, ITEMS.inicio];

function isActive(pathname: string, item: Item) {
  if (item.href === "/") return pathname === "/";
  if (pathname.startsWith("/solicitudes/nueva")) return item.href === "/solicitudes/nueva";
  return [item.href, ...(item.also ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
}

function NavLink({ item, pathname, unread, onNavigate }: { item: Item; pathname: string; unread: number; onNavigate?: () => void }) {
  const active = isActive(pathname, item);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium ${
        active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white"
      }`}
    >
      <Icon className={`size-5 shrink-0 ${active ? "text-esmeralda" : ""}`} aria-hidden />
      <span className="flex-1">{item.label}</span>
      {item.soon && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-slate-200">Pronto<span className="sr-only">: sección en construcción</span></span>}
      {item.href === "/avisos" && unread > 0 && (
        <span className="tabular rounded-full bg-red-700 px-1.5 py-0.5 text-xs font-semibold text-white">
          {unread}
          <span className="sr-only"> sin leer</span>
        </span>
      )}
    </Link>
  );
}

function NavGroups({ flags, onNavigate }: { flags: NavFlags; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="space-y-6">
      {groups(flags).map((g, i) => (
        <div key={i}>
          {g.title && <p className="mb-1 px-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((item) => (
              <li key={item.href}>
                <NavLink item={item} pathname={pathname} unread={flags.unread} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const LEGAL_LINKS = [
  { href: "/requisitos", label: "Catálogo de requisitos" },
  { href: "/terminos", label: "Términos" },
  { href: "/privacidad", label: "Privacidad" },
];

function LegalLinks() {
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 px-3 text-xs text-slate-400">
      {LEGAL_LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="hover:text-white hover:underline">
          {l.label}
        </Link>
      ))}
    </p>
  );
}

/** Navegación lateral (escritorio). */
export function SideNav({ flags }: { flags: NavFlags }) {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-marino lg:flex">
      <div className="px-5 py-5">
        <Link href="/" aria-label="Homologa Prevención, ir al inicio">
          <Logo inverse />
        </Link>
      </div>
      <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 pb-4">
        <NavGroups flags={flags} />
      </nav>
      <div className="border-t border-white/10 py-4">
        <LegalLinks />
      </div>
    </aside>
  );
}

/** Navegación inferior (móvil) + menú completo en una hoja. */
export function MobileNav({ flags }: { flags: NavFlags }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <nav aria-label="Accesos rápidos" className="fixed inset-x-0 bottom-0 z-30 border-t border-borde bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="grid auto-cols-fr grid-flow-col">
          {mobileTabs(flags).map((item) => {
            const active = isActive(pathname, item);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? "text-marino" : "text-slate-500"}`}
                >
                  <span className="relative">
                    <Icon className={`size-5 ${active ? "text-emerald-700" : ""}`} aria-hidden />
                    {item.href === "/avisos" && flags.unread > 0 && (
                      <span className="tabular absolute -top-1.5 -right-2.5 rounded-full bg-red-700 px-1 text-[10px] leading-4 font-semibold text-white">
                        {flags.unread}
                        <span className="sr-only"> sin leer</span>
                      </span>
                    )}
                  </span>
                  {item.short ?? item.label}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-expanded={open}
              aria-controls="menu-movil"
              className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500"
            >
              <Menu className="size-5" aria-hidden />
              Menú
            </button>
          </li>
        </ul>
      </nav>

      {open && (
        <div id="menu-movil" role="dialog" aria-modal="true" aria-label="Menú" className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-marino lg:hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <Logo inverse />
            <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-lg text-white hover:bg-white/10" autoFocus>
              <X className="size-6" aria-hidden />
              <span className="sr-only">Cerrar menú</span>
            </button>
          </div>
          <nav aria-label="Principal" className="flex-1 px-3 pb-4">
            <NavGroups flags={flags} onNavigate={() => setOpen(false)} />
          </nav>
          <div className="space-y-4 border-t border-white/10 px-3 py-4">
            <form action={logoutAction}>
              <button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white">
                <LogOut className="size-5" aria-hidden /> Salir
              </button>
            </form>
            <LegalLinks />
          </div>
        </div>
      )}
    </>
  );
}
