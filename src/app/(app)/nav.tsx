"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Inicio" },
  { href: "/mi-empresa", label: "Mi empresa" },
  { href: "/trabajadores", label: "Trabajadores" },
  { href: "/contratos", label: "Mis contratos" },
  { href: "/pendientes", label: "Pendientes" },
  { href: "/informes", label: "Informes" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-wrap gap-1">
      {items.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
              active
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
