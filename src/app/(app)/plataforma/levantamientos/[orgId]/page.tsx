import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { getIntakeForPlatform } from "@/server/intake";
import { formatDate, kindLabel } from "@/components/labels";
import { formatRut } from "@/lib/rut";
import { DOCS, DOC_STATE_LABEL, ORGANISMOS, REQUESTS, RISKS, type IntakeAnswers } from "@/lib/intake";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-1.5 sm:grid-cols-[16rem_1fr]">
      <dt className="text-slate-500">{label}</dt>
      <dd>{value || <span className="text-slate-400">Sin respuesta</span>}</dd>
    </div>
  );
}

function Block({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
      <h2 className="mb-2 font-semibold">{n}. {title}</h2>
      <dl>{children}</dl>
    </section>
  );
}

const day = (v: string | null) => (v ? formatDate(new Date(v + "T12:00:00")) : null);

export default async function LevantamientoDetalle({ params }: PageProps<"/plataforma/levantamientos/[orgId]">) {
  const { orgId } = await params;
  const { ctx } = await requireAccess();
  let org;
  try {
    org = await getIntakeForPlatform(ctx, orgId);
  } catch (e) {
    if (e instanceof AccessDenied) notFound();
    throw e;
  }
  if (!org?.intake) notFound();
  const a = org.intake.answers as IntakeAnswers;
  const label = <T extends { key: string; label: string }>(list: readonly T[], k: string | null) => list.find((x) => x.key === k)?.label ?? null;

  return (
    <div className="space-y-4">
      <Link href="/plataforma/levantamientos" className="text-sm text-slate-500 hover:underline">← Levantamientos</Link>
      <div>
        <h1 className="text-2xl font-semibold">{org.legalName}</h1>
        <p className="text-slate-600">
          {kindLabel[org.kind]} · RUT {formatRut(org.rut)} ·{" "}
          {org.intake.submittedAt ? `enviado el ${formatDate(org.intake.submittedAt)}` : `borrador, última edición ${formatDate(org.intake.updatedAt)}`}
        </p>
      </div>
      <Block n={1} title="Datos de la empresa">
        <Row label="Razón social" value={a.empresa.razonSocial} />
        <Row label="RUT" value={a.empresa.rut && formatRut(a.empresa.rut)} />
        <Row label="Domicilio comercial" value={a.empresa.domicilio} />
        <Row label="Representante legal" value={[a.empresa.representante, a.empresa.representanteRut && formatRut(a.empresa.representanteRut)].filter(Boolean).join(" · ")} />
      </Block>
      <Block n={2} title="Cantidad de trabajadores">
        <Row label="Actuales" value={a.trabajadores.actuales} />
        <Row label="Se incorporarán" value={a.trabajadores.proximos} />
      </Block>
      <Block n={3} title="Cargos y funciones">
        {a.cargos.length ? a.cargos.map((c, i) => <Row key={i} label={`${c.cargo}${c.cantidad !== null ? ` (${c.cantidad})` : ""}`} value={c.funciones} />) : <Row label="Cargos" value={null} />}
      </Block>
      <Block n={4} title="Actividad económica">
        <Row label="Rubro" value={a.actividad.rubro} />
        <Row label="Trabajos o servicios" value={a.actividad.servicios} />
      </Block>
      <Block n={5} title="Centros de trabajo y faenas">
        {a.centros.length ? a.centros.map((c, i) => <Row key={i} label={c.tipo === "ACTUAL" ? "Actual" : "Próximo"} value={[c.direccion, c.comuna, c.mandante && `mandante: ${c.mandante}`].filter(Boolean).join(" · ")} />) : <Row label="Lugares" value={null} />}
      </Block>
      <Block n={6} title="Organismo administrador">
        <Row label="Organismo" value={label(ORGANISMOS, a.organismo.nombre)} />
        <Row label="Asesoría preventiva" value={a.organismo.asesoria && { SI: "Sí", NO: "No", NO_SABE: "No sabe" }[a.organismo.asesoria]} />
      </Block>
      <Block n={7} title="Documentación preventiva">
        {DOCS.map((d) => <Row key={d.key} label={d.label} value={a.documentos[d.key] ? DOC_STATE_LABEL[a.documentos[d.key]!] : null} />)}
        {a.documentosOtros && <Row label="Otros" value={a.documentosOtros} />}
      </Block>
      <Block n={8} title="Riesgos">
        <Row label="Presentes" value={a.riesgos.map((r) => label(RISKS, r)).join(", ")} />
        {a.riesgosOtros && <Row label="Otros" value={a.riesgosOtros} />}
      </Block>
      <Block n={9} title="Requerimientos del mandante">
        <Row label="Trabaja para un mandante" value={a.mandante.trabaja === "SI" ? "Sí" : a.mandante.trabaja === "NO" ? "No" : null} />
        <Row label="Mandantes" value={a.mandante.nombres} />
        <Row label="Le han pedido" value={a.mandante.solicitudes.map((r) => label(REQUESTS, r)).join(", ")} />
        <Row label="Detalle" value={a.mandante.detalle} />
      </Block>
      <Block n={10} title="Plazos">
        <Row label="Inicio de actividades" value={day(a.plazos.inicio)} />
        <Row label="Documentación lista para" value={day(a.plazos.entrega)} />
        {a.comentarios && <Row label="Comentarios" value={a.comentarios} />}
      </Block>
    </div>
  );
}
