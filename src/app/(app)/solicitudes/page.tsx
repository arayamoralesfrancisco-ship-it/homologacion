import type { Metadata } from "next";
import { Building2, ClipboardList, FileCheck2, HardHat, MessageSquareText, Paperclip, UserCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Alert } from "@/components/ui/alert";
import { Card, SoonTag } from "@/components/ui/cards";

export const metadata: Metadata = { title: "Planteamiento y solicitudes · Homologa Prevención" };

// Vista informativa de la Fase 1: aún no existe el módulo de solicitudes, por eso no hay formularios ni botones de envío.
const STEPS = [
  { icon: MessageSquareText, title: "Nos cuentas qué necesitas", text: "En tus palabras. No necesitas saber el nombre de ningún decreto." },
  { icon: ClipboardList, title: "Respondes preguntas simples", text: "Se adaptan a si eres mandante, contratista o subcontratista. Puedes guardar y seguir después." },
  { icon: Paperclip, title: "Adjuntas lo que tengas", text: "Si tienes documentos, los subes desde el celular o el computador. Si no, también puedes avanzar." },
  { icon: UserCheck, title: "Nuestro equipo revisa tu caso", text: "Te diremos qué documentos corresponden, qué falta y el alcance del servicio." },
  { icon: FileCheck2, title: "Elaboramos y validamos", text: "Un prevencionista o abogado, según corresponda, revisa cada documento antes de entregarlo." },
];

const QUESTIONS = [
  { icon: Building2, title: "Tu organización", why: "Para saber quién solicita y a qué tipo de empresa corresponden las obligaciones." },
  { icon: HardHat, title: "La faena o servicio", why: "Dónde y qué trabajo se hará, con cuántas personas y qué riesgos tiene." },
  { icon: FileCheck2, title: "Tus documentos actuales", why: "Qué tienes vigente, qué está vencido y qué no sabes si aplica." },
];

const EXAMPLES = [
  "Voy a comenzar trabajos en una obra y me pidieron documentos de prevención.",
  "Necesito preparar la documentación para el ingreso de trabajadores.",
  "Necesito actualizar mi matriz de riesgos.",
  "No sé qué documentos necesito; quiero que me orienten.",
];

export default function SolicitudesPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Planteamiento y solicitudes"
        description="Cuéntanos qué necesitas resolver. Nosotros te ayudamos a identificar los documentos que corresponden."
        actions={<SoonTag />}
      />

      <Alert tone="info" title="Esta sección está en construcción">
        Todavía no puedes enviar solicitudes desde la plataforma. Aquí te mostramos cómo funcionará. Mientras tanto, puedes seguir gestionando tus
        trabajadores y documentos en las otras secciones.
      </Alert>

      <section aria-labelledby="como-funciona" className="space-y-4">
        <h2 id="como-funciona" className="text-lg font-semibold text-marino">
          Cómo funcionará
        </h2>
        <ol className="grid gap-3 md:grid-cols-5">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-2xl border border-borde bg-superficie p-4 md:flex-col">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-marino text-white">
                <s.icon className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-500">Paso {i + 1}</p>
                <p className="font-semibold text-marino">{s.title}</p>
                <p className="mt-1 text-sm text-slate-600">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold text-marino">Lo que te preguntaremos y por qué</h2>
          <ul className="mt-3 space-y-3">
            {QUESTIONS.map((q) => (
              <li key={q.title} className="flex gap-3">
                <q.icon className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden />
                <div>
                  <p className="font-medium">{q.title}</p>
                  <p className="text-sm text-slate-600">{q.why}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-slate-500">Solo pediremos antecedentes pertinentes para tu caso.</p>
        </Card>
        <Card>
          <h2 className="font-semibold text-marino">Ejemplos de lo que puedes escribirnos</h2>
          <ul className="mt-3 space-y-2">
            {EXAMPLES.map((e) => (
              <li key={e} className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                «{e}»
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <p className="text-sm text-slate-500">
        El primer resultado será un diagnóstico preliminar, no una declaración de cumplimiento legal. Ningún documento se entrega sin revisión de un
        profesional.
      </p>
    </div>
  );
}
