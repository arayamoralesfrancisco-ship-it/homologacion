import type { Metadata } from "next";
import { DraftNotice } from "@/components/draft-notice";

export const metadata: Metadata = { title: "Términos · Homologa Prevención" };

export default function TerminosPage() {
  return (
    <article className="space-y-4 text-sm leading-relaxed text-slate-700">
      <h1 className="text-2xl font-semibold text-slate-900">
        Términos del servicio
      </h1>
      <DraftNotice />
      <h2 className="text-lg font-semibold text-slate-900">
        1. Qué es el servicio
      </h2>
      <p>
        Una plataforma para que empresas mandantes y contratistas gestionen
        documentos, revisiones, homologación de empresas y habilitación de
        trabajadores. Cada empresa ve solo su propia información y la que otra
        empresa le comparte por un vínculo.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">2. Quién decide</h2>
      <p>
        Las aprobaciones, observaciones, homologaciones y habilitaciones las
        decide siempre una persona de la empresa mandante. La plataforma no
        aprueba sola. Las sugerencias automáticas, si se activan, son solo
        apoyo.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">
        3. Información legal de referencia
      </h2>
      <p>
        El catálogo de requisitos orienta, pero no es asesoría legal. Algunos
        requisitos están marcados «requiere revisión» porque su fundamento aún
        no está validado por un profesional. Cada empresa es responsable de
        cumplir la normativa que le aplica.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">4. Cuentas</h2>
      <p>
        Cada persona usa su propia cuenta. Los administradores deben activar la
        verificación en dos pasos. Las acciones importantes quedan registradas
        en una auditoría que no se puede modificar.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">5. Pagos</h2>
      <p>
        Hoy los pagos están en <strong>modo demostración</strong>: no se cobra
        nada. Precios y condiciones en la página de precios. El estado de pago
        no altera el cumplimiento documental.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">
        6. Certificaciones
      </h2>
      <p>
        La plataforma no está certificada en ISO/IEC 27001 ni en otra norma.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">7. Contacto</h2>
      <p>[Responsable del servicio y correo de contacto: por definir.]</p>
    </article>
  );
}
