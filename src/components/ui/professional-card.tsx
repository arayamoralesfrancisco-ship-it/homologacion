import type { Professional } from "@/server/professional";

/** «Tu prevencionista»: foto (o iniciales), nombre y registro SEREMI. */
export function ProfessionalCard({ p, title = "Tu prevencionista" }: { p: Professional; title?: string }) {
  const initials = p.name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <section className="flex items-center gap-4 rounded-3xl border-2 border-borde bg-white p-5">
      {p.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto privada servida por la app, sin optimizador
        <img src={p.photoUrl} alt="" className="size-16 shrink-0 rounded-full object-cover" />
      ) : (
        <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-full bg-esmeralda text-2xl font-extrabold text-marino">
          {initials}
        </span>
      )}
      <div>
        <p className="text-sm font-bold tracking-wide text-slate-500 uppercase">{title}</p>
        <p className="text-xl font-extrabold text-marino">{p.name}</p>
        <p className="text-base text-slate-600">
          Prevencionista de Riesgos{p.registry ? ` · Registro SEREMI N° ${p.registry}` : ""}
        </p>
      </div>
    </section>
  );
}
