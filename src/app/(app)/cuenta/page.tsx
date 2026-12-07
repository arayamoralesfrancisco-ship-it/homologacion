import { requireAccess } from "@/server/auth/current";
import { db } from "@/server/db";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { formatDate } from "@/components/labels";
import { changePasswordAction } from "./actions";

const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2";

export default async function CuentaPage() {
  const { user } = await requireAccess();
  const u = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      email: true,
      passwordChangedAt: true,
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mi cuenta</h1>
        <p className="text-slate-600">{u.email}</p>
      </div>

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
