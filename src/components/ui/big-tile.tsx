import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Bloque grande de color con ícono: la opción principal de una pantalla (diseño maximalista). */
const palettes = {
  marino: "bg-marino text-white [&_.tile-icon]:bg-white/10 [&_.tile-icon]:text-esmeralda [&_.tile-desc]:text-slate-200",
  esmeralda: "bg-esmeralda text-marino [&_.tile-icon]:bg-marino/10 [&_.tile-desc]:text-marino/80",
  cielo: "bg-sky-700 text-white [&_.tile-icon]:bg-white/15 [&_.tile-desc]:text-sky-50",
  ambar: "bg-ambar text-marino [&_.tile-icon]:bg-marino/10 [&_.tile-desc]:text-marino/80",
  blanco: "bg-white text-marino border-2 border-marino/10 [&_.tile-icon]:bg-marino [&_.tile-icon]:text-white [&_.tile-desc]:text-slate-600",
} as const;

export type TilePalette = keyof typeof palettes;

export function BigTile({
  href,
  icon: Icon,
  title,
  description,
  palette = "marino",
  badge,
}: {
  href: string;
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  palette?: TilePalette;
  badge?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`group flex min-h-32 items-center gap-4 rounded-3xl p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg sm:p-6 ${palettes[palette]}`}
    >
      <span className="tile-icon grid size-16 shrink-0 place-items-center rounded-2xl sm:size-20">
        <Icon className="size-9 sm:size-10" aria-hidden strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-xl leading-tight font-extrabold sm:text-2xl">
          {title}
          {badge}
        </span>
        {description && <span className="tile-desc mt-1 block text-base leading-snug">{description}</span>}
      </span>
      <ArrowRight className="size-7 shrink-0 opacity-70 transition group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}
