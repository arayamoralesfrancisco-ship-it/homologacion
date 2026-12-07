"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Menú corto según el tipo de empresa: la contratista carga documentos y la mandante los revisa.
const CONTRATISTA = [
  { href: "/", label: "Inicio" },
  { href: "/levantamiento", label: "Levantamiento" },
  { href: "/pendientes", label: "Lo que me falta" },
  { href: "/mi-empresa/documentos", label: "Documentos de la empresa" },
  { href: "/trabajadores", label: "Mis trabajadores" },
  { href: "/mi-empresa", label: "Mi empresa" },
];
const MANDANTE = [
  { href: "/", label: "Inicio" },
  { href: "/levantamiento", label: "Levantamiento" },
  { href: "/pendientes", label: "Documentos por revisar" },
  { href: "/mi-empresa", label: "Mis contratistas" },
  { href: "/contratos", label: "Contratos" },
];

export function Nav({ contratista, mandante }: { contratista: boolean; mandante: boolean }) {
  const pathname = usePathname();
  const items = [...(contratista ? CONTRATISTA : []), ...(mandante ? MANDANTE : [])].filter(
    (it, i, all) => all.findIndex((x) => x.href === it.href) === i,
  );
  return (
    <nav aria-label="Principal" className="flex flex-wrap gap-1">
      {items.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/" &&
            pathname.startsWith(item.href + "/") &&
            !items.some((x) => x.href.startsWith(item.href + "/") && pathname.startsWith(x.href)));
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
