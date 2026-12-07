import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-xl font-semibold">No encontramos lo que buscas</h1>
      <p className="mt-2 text-slate-600">Puede que no exista o que no tengas acceso.</p>
      <Link href="/" className="mt-6 inline-block rounded-lg bg-slate-900 px-4 py-2 text-white">
        Volver al inicio
      </Link>
    </main>
  );
}
