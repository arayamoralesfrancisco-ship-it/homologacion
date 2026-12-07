import QRCode from "qrcode";
import { requireAccess, isAdmin } from "@/server/auth/current";
import { db } from "@/server/db";
import { decrypt } from "@/server/crypto";
import { otpauthUri } from "@/server/auth/totp";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { formatDate } from "@/components/labels";
import {
  changePasswordAction,
  disableMfaAction,
  startMfaAction,
} from "./actions";
import { MfaConfirm } from "./mfa-confirm";

const input = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2";

export default async function CuentaPage({
  searchParams,
}: PageProps<"/cuenta">) {
  const { user, ctx } = await requireAccess();
  const required = (await searchParams).mfa === "requerida";
  const u = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      email: true,
      mfaEnabledAt: true,
      mfaSecretEnc: true,
      passwordChangedAt: true,
    },
  });
  const pendingSecret =
    !u.mfaEnabledAt && u.mfaSecretEnc ? decrypt(u.mfaSecretEnc) : null;
  const qr = pendingSecret
    ? await QRCode.toString(otpauthUri(pendingSecret, u.email), {
        type: "svg",
        margin: 1,
        width: 200,
      })
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mi cuenta</h1>
        <p className="text-slate-600">{u.email}</p>
      </div>

      {required && (
        <p
          role="alert"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
        >
          Como administrador, debes activar la verificación en dos pasos antes
          de continuar.
        </p>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Verificación en dos pasos</h2>
        <p className="text-sm text-slate-600">
          Además de tu contraseña, al ingresar te pediremos un código de tu
          celular. Así, aunque alguien conozca tu contraseña, no puede entrar.
          {isAdmin(user, ctx) && " Recomendado para administradores."}
        </p>
        {u.mfaEnabledAt ? (
          <>
            <p className="text-sm">
              <span aria-hidden>✓ </span>Activa desde el{" "}
              {formatDate(u.mfaEnabledAt)}.
            </p>
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-600 underline">
                Desactivar
              </summary>
              <ActionForm
                action={disableMfaAction}
                submitLabel="Desactivar verificación"
                className="mt-3 max-w-sm space-y-3"
              >
                <Field label="Contraseña">
                  <input
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    className={input}
                  />
                </Field>
                <Field label="Código actual o de recuperación">
                  <input name="code" required className={input} />
                </Field>
              </ActionForm>
            </details>
          </>
        ) : pendingSecret ? (
          <div className="space-y-3 text-sm">
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                Instala una aplicación de autenticación en tu celular (Google
                Authenticator, Microsoft Authenticator u otra).
              </li>
              <li>Escanea este código QR con la aplicación.</li>
              <li>Escribe el código de 6 dígitos que aparece.</li>
            </ol>
            <div
              className="w-[200px] rounded-lg border border-slate-200 p-2"
              dangerouslySetInnerHTML={{ __html: qr! }}
            />
            <p className="text-slate-500">
              ¿No puedes escanear? Ingresa esta clave en la aplicación:{" "}
              <code className="rounded bg-slate-100 px-1 break-all">
                {pendingSecret}
              </code>
            </p>
            <MfaConfirm />
          </div>
        ) : (
          <form action={startMfaAction}>
            <button className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">
              Activar verificación en dos pasos
            </button>
          </form>
        )}
      </section>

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
