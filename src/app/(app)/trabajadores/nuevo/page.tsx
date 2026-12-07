import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { ActionForm } from "@/components/action-form";
import { Field, Select, TextInput } from "@/components/fields";
import { createWorkerAction } from "../actions";

export default async function NuevoTrabajadorPage() {
  const { ctx } = await requireAccess();
  const employers = ctx.memberships.filter(
    (m) =>
      m.kind === "CONTRATISTA" &&
      (m.role === "ORG_ADMIN" || m.role === "ENCARGADO_DOCUMENTAL"),
  );
  if (!employers.length) redirect("/trabajadores");

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <Link
        href="/trabajadores"
        className="text-sm text-slate-500 hover:underline"
      >
        ← Trabajadores
      </Link>
      <div>
        <p className="text-sm text-slate-500">Paso 1 de 3 · Datos básicos</p>
        <h1 className="text-2xl font-semibold">Agregar trabajador</h1>
        <p className="mt-1 text-sm text-slate-600">
          Solo pedimos lo necesario. Luego eliges el contrato y verás qué
          documentos se requieren.
        </p>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <ActionForm action={createWorkerAction} submitLabel="Continuar">
          {employers.length === 1 ? (
            <input
              type="hidden"
              name="employerId"
              value={employers[0].organizationId}
            />
          ) : (
            <Field label="Empresa empleadora">
              <Select name="employerId" required>
                {employers.map((e) => (
                  <option key={e.organizationId} value={e.organizationId}>
                    {e.legalName}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="RUT" hint="Ejemplo: 12.345.678-5">
            <TextInput name="rut" required autoComplete="off" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombres">
              <TextInput name="firstName" required />
            </Field>
            <Field label="Apellidos">
              <TextInput name="lastName" required />
            </Field>
          </div>
          <Field label="Cargo">
            <TextInput
              name="position"
              required
              placeholder="Ej.: Soldador, Operador de grúa"
            />
          </Field>
          <Field
            label="Tipo de vínculo"
            hint="Define qué requisitos laborales corresponden."
          >
            <Select name="link" defaultValue="CONTRATO_TRABAJO">
              <option value="CONTRATO_TRABAJO">Contrato de trabajo</option>
              <option value="HONORARIOS">Honorarios</option>
              <option value="OTRO">Otro</option>
            </Select>
          </Field>
        </ActionForm>
      </div>
    </div>
  );
}
