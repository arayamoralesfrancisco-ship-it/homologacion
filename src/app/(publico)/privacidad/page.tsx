import type { Metadata } from "next";
import { DraftNotice } from "@/components/draft-notice";

export const metadata: Metadata = { title: "Privacidad · Homologa Prevención" };

export default function PrivacidadPage() {
  return (
    <article className="space-y-4 text-sm leading-relaxed text-slate-700">
      <h1 className="text-2xl font-semibold text-slate-900">
        Política de privacidad
      </h1>
      <DraftNotice />
      <h2 className="text-lg font-semibold text-slate-900">
        Qué datos guardamos
      </h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          De las cuentas: nombre, correo y contraseña (guardada cifrada de forma
          irreversible, nunca en texto).
        </li>
        <li>De las empresas: razón social, RUT y datos de contacto.</li>
        <li>
          De los trabajadores: los datos y documentos que su empleador sube para
          acreditar el cumplimiento.
        </li>
        <li>Registro de acciones (auditoría): quién hizo qué y cuándo.</li>
      </ul>
      <h2 className="text-lg font-semibold text-slate-900">
        Para qué los usamos
      </h2>
      <p>
        Solo para prestar el servicio: revisar documentos, homologar empresas,
        habilitar trabajadores, avisar vencimientos y emitir informes.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">Quién los ve</h2>
      <p>
        Cada empresa ve solo su información. Una mandante ve los documentos de
        sus contratistas solo dentro de un vínculo activo. Los documentos se
        guardan en un almacenamiento privado, sin enlaces públicos; cada
        descarga pasa por un control de permisos y queda registrada.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">Dónde se guardan</h2>
      <p>
        En servidores de Supabase (región São Paulo, Brasil) y la aplicación
        funciona en Vercel. Hay respaldos diarios.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">
        Pagos e inteligencia artificial
      </h2>
      <p>
        No pedimos ni guardamos datos de tarjetas. Hoy no se envía información a
        ningún servicio de inteligencia artificial externo; si se activa, se
        informará aquí antes.
      </p>
      <h2 className="text-lg font-semibold text-slate-900">Tus derechos</h2>
      <p>
        Puedes pedir acceso, corrección o eliminación de tus datos (Ley 19.628 y
        Ley 21.719). Hoy estas solicitudes se atienden a mano: [correo de
        contacto por definir].
      </p>
    </article>
  );
}
