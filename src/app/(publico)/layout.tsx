import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { buttonClass } from "@/components/ui/button";

const PUBLIC_LINKS = [
  { href: "/precios", label: "Precios" },
  { href: "/terminos", label: "Términos" },
  { href: "/privacidad", label: "Privacidad" },
];

export default function PublicoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" aria-label="Homologa Prevención, ir al inicio">
            <Logo />
          </Link>
          <Link
            href="/login"
            className={buttonClass.primary}
          >
            Ingresar
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8">
        {children}
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-3xl gap-4 px-4 py-4 text-sm text-slate-500">
          {PUBLIC_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
      </footer>
    </div>
  );
}
