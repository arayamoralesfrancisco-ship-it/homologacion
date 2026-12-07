import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/server/auth/current";
import { listOrgAdminView } from "@/server/admin";
import { ActionForm } from "@/components/action-form";
import { LinkForm } from "@/components/link-form";
import { Field, Select, TextInput } from "@/components/fields";
import { formatDate, roleLabel } from "@/components/labels";
import {
  changeRoleAction,
  inviteAction,
  removeMemberAction,
  resetLinkAction,
  revokeInvitationAction,
} from "./actions";

export default async function AdministracionPage({
  searchParams,
}: PageProps<"/administracion">) {
  const { ctx } = await requireAccess();
  const adminOrgs = ctx.memberships.filter((m) => m.role === "ORG_ADMIN");
  const orgParam = (await searchParams).org;
  const orgId =
    typeof orgParam === "string" ? orgParam : adminOrgs[0]?.organizationId;
  const view = orgId ? await listOrgAdminView(ctx, orgId) : null;
  if (!view) notFound();
  const { org, members, invitations, roles } = view;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Administración</h1>
          <p className="text-slate-600">{org.legalName}</p>
        </div>
        <Link
          href={`/administracion/auditoria?org=${org.id}`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          Ver registro de auditoría
        </Link>
      </div>
      {adminOrgs.length > 1 && (
        <nav className="flex flex-wrap gap-2 text-sm">
          {adminOrgs.map((m) => (
            <Link
              key={m.organizationId}
              href={`/administracion?org=${m.organizationId}`}
              className={`rounded-lg px-3 py-1.5 ${m.organizationId === org.id ? "bg-slate-900 text-white" : "border border-slate-300"}`}
            >
              {m.legalName}
            </Link>
          ))}
        </nav>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white">
        <header className="border-b border-slate-200 px-5 py-3">
          <h2 className="font-semibold">Personas · {members.length}</h2>
        </header>
        <ul className="divide-y divide-slate-100">
          {members.map((m) => (
            <li key={m.id} className="space-y-2 px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">
                    {m.user.name}{" "}
                    {!m.user.active && (
                      <span className="text-red-700">(desactivada)</span>
                    )}
                  </div>
                  <div className="text-slate-500">
                    {m.user.email} · {roleLabel[m.role]} · último ingreso{" "}
                    {formatDate(m.user.lastLoginAt)} ·{" "}
                    {m.user.mfaEnabledAt
                      ? "con verificación en dos pasos"
                      : "sin verificación en dos pasos"}
                  </div>
                </div>
              </div>
              {m.userId !== ctx.userId && (
                <details>
                  <summary className="cursor-pointer text-slate-600 underline">
                    Gestionar
                  </summary>
                  <div className="mt-3 grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
                    <ActionForm
                      action={changeRoleAction}
                      submitLabel="Cambiar rol"
                      className="space-y-2"
                    >
                      <input type="hidden" name="membershipId" value={m.id} />
                      <Select name="role" defaultValue={m.role}>
                        {roles.map((r) => (
                          <option key={r} value={r}>
                            {roleLabel[r]}
                          </option>
                        ))}
                      </Select>
                    </ActionForm>
                    <LinkForm
                      action={resetLinkAction}
                      submitLabel="Crear enlace para nueva contraseña"
                      className="space-y-2"
                    >
                      <input type="hidden" name="userId" value={m.userId} />
                      <p className="text-xs text-slate-500">
                        Si olvidó su contraseña.
                      </p>
                    </LinkForm>
                    <ActionForm
                      action={removeMemberAction}
                      submitLabel="Quitar de la empresa"
                      className="space-y-2"
                    >
                      <input type="hidden" name="membershipId" value={m.id} />
                      <p className="text-xs text-slate-500">
                        Pierde el acceso a esta empresa. Su historial se
                        conserva.
                      </p>
                    </ActionForm>
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Invitar a una persona</h2>
        <LinkForm
          action={inviteAction}
          submitLabel="Crear invitación"
          className="grid gap-3 sm:grid-cols-2"
        >
          <input type="hidden" name="organizationId" value={org.id} />
          <Field label="Nombre">
            <TextInput name="name" required />
          </Field>
          <Field label="Correo">
            <TextInput name="email" type="email" required />
          </Field>
          <Field label="Rol">
            <Select name="role" required defaultValue={roles[roles.length - 1]}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {roleLabel[r]}
                </option>
              ))}
            </Select>
          </Field>
        </LinkForm>
        {invitations.length > 0 && (
          <div>
            <h3 className="text-sm font-medium text-slate-700">
              Invitaciones pendientes
            </h3>
            <ul className="mt-2 space-y-2 text-sm">
              {invitations.map((i) => (
                <li
                  key={i.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    {i.name} · {i.email} · {roleLabel[i.role]} · vence{" "}
                    {formatDate(i.expiresAt)}
                  </span>
                  <ActionForm
                    action={revokeInvitationAction}
                    submitLabel="Anular"
                    className="inline"
                  >
                    <input type="hidden" name="invitationId" value={i.id} />
                  </ActionForm>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
