import { PageHeader } from "@/components/ui/page-header";
import { requireAccess } from "@/server/auth/current";
import { db } from "@/server/db";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { formatDate } from "@/components/labels";
import { FileInput } from "@/components/file-input";
import { ProfessionalCard } from "@/components/ui/professional-card";
import { getProfessional } from "@/server/professional";
import { changePasswordAction, professionalProfileAction } from "./actions";

const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2";

export default async function CuentaPage() {
  const { user } = await requireAccess();
  const u = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      email: true,
      passwordChangedAt: true,
      professionalRole: true,
      professionalRegistry: true,
    },
  });
  const pro = u.professionalRole === "PREVENCIONISTA" ? await getProfessional() : null;

  return (
    <div className="space-y-6">
      <PageHeader title="Mi perfil" description={u.email} />

      {pro?.id === user.id && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="font-semibold">Lo que ven tus clientes</h2>
            <p className="text-sm text-slate-500">Aparece en cada solicitud y en cada documento que entregas.</p>
          </div>
          <ProfessionalCard p={pro} />
          <ActionForm action={professionalProfileAction} submitLabel="Guardar" className="max-w-sm space-y-3">
            <Field label="N° de registro SEREMI de Salud">
              <input name="registry" defaultValue={u.professionalRegistry ?? ""} maxLength={40} className={input} />
            </Field>
            <Field label="Tu foto (opcional)" hint="Una foto de frente, como la del carnet. JPG o PNG.">
              <FileInput name="photo" accept="image/jpeg,image/png,image/webp" required={false} />
            </Field>
          </ActionForm>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Cambiar contraseña</h2>
        {u.passwordChangedAt && (
          <p className="text-sm text-slate-500">
            Último cambio: {formatDate(u.passwordChangedAt)}.
          </p>
        )}
        <ActionForm
          action={changePasswordAction}
          submitLabel="Cambiar contraseña"
          className="max-w-sm space-y-3"
        >
          <Field label="Contraseña actual">
            <input
              name="current"
              type="password"
              required
              autoComplete="current-password"
              className={input}
            />
          </Field>
          <Field
            label="Contraseña nueva"
            hint="Al menos 12 caracteres. Puedes usar una frase."
          >
            <input
              name="next"
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              className={input}
            />
          </Field>
          <Field label="Repite la contraseña nueva">
            <input
              name="confirm"
              type="password"
              required
              minLength={12}
              autoComplete="new-password"
              className={input}
            />
          </Field>
        </ActionForm>
      </section>
    </div>
  );
}
