import { Building2 } from "lucide-react";
import { EmptyState } from "@/components/ui/cards";
import { PageHeader } from "@/components/ui/page-header";
import Link from "next/link";
import { requireAccess } from "@/server/auth/current";
import { getCompanyProfile } from "@/server/workers";
import { ProfileForm } from "./profile-form";
import { ActionForm } from "@/components/action-form";
import { shareBookAction } from "../evidence-actions";
import { aiToggleAction } from "../ai-actions";
import { aiAvailable } from "@/server/ai/assist";
import { db } from "@/server/db";
import {
  listCounterparties,
  listMyOrganizations,
  listSites,
} from "@/server/access";
import { listHomologations } from "@/server/review";
import { listInvitations } from "@/server/relationships";
import { answerInvitationAction, inviteContratistaAction } from "./actions";
import { Field, TextInput } from "@/components/fields";
import { HabilitationBadge } from "@/components/status";
import {
  formatDate,
  orgTypeLabel,
  relationshipStatusLabel,
  roleLabel,
} from "@/components/labels";

function Invitations({
  orgId,
  kind,
  isAdmin,
  invitations,
}: {
  orgId: string;
  kind: "MANDANTE" | "CONTRATISTA";
  isAdmin: boolean;
  invitations: Awaited<ReturnType<typeof listInvitations>>;
}) {
  if (!isAdmin) return null;
  const mine =
    kind === "MANDANTE"
      ? invitations.sent.filter((i) => i.mandante.id === orgId)
      : invitations.received.filter((i) => i.contratista.id === orgId);
  return (
    <div className="mb-3 space-y-2">
      {mine.map((i) => {
        const other = kind === "MANDANTE" ? i.contratista : i.mandante;
        return (
          <div
            key={i.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-950"
          >
            <div>
              {kind === "MANDANTE" ? "Invitación enviada a " : "Invitación de "}
              <strong>{other.legalName}</strong> (RUT {other.rut}) ·{" "}
              {formatDate(i.createdAt)}
              {i.message && <div className="mt-1">«{i.message}»</div>}
            </div>
            <span className="flex gap-2">
              {kind === "CONTRATISTA" ? (
                <>
                  <ActionForm action={answerInvitationAction} submitLabel="Aceptar" className="inline">
                    <input type="hidden" name="invitationId" value={i.id} />
                    <input type="hidden" name="answer" value="ACEPTADA" />
                  </ActionForm>
                  <ActionForm action={answerInvitationAction} submitLabel="Rechazar" className="inline">
                    <input type="hidden" name="invitationId" value={i.id} />
                    <input type="hidden" name="answer" value="RECHAZADA" />
                  </ActionForm>
                </>
              ) : (
                <ActionForm action={answerInvitationAction} submitLabel="Cancelar invitación" className="inline">
                  <input type="hidden" name="invitationId" value={i.id} />
                  <input type="hidden" name="answer" value="CANCELADA" />
                </ActionForm>
              )}
            </span>
          </div>
        );
      })}
      {kind === "MANDANTE" && (
        <details className="rounded-lg border border-slate-200 p-3 text-sm">
          <summary className="cursor-pointer font-medium">
            Invitar a una empresa contratista
          </summary>
          <ActionForm
            action={inviteContratistaAction}
            submitLabel="Enviar invitación"
            className="mt-3 space-y-3"
          >
            <input type="hidden" name="mandanteId" value={orgId} />
            <Field label="RUT de la empresa" hint="La empresa debe estar registrada en la plataforma.">
              <TextInput name="rut" required placeholder="76.123.456-7" />
            </Field>
            <Field label="Mensaje (opcional)">
              <TextInput name="message" maxLength={500} />
            </Field>
          </ActionForm>
        </details>
      )}
    </div>
  );
}

export default async function MiEmpresaPage() {
  const { ctx } = await requireAccess();
  const [orgs, counterparties, sites, homologations, invitations] =
    await Promise.all([
      listMyOrganizations(ctx),
      listCounterparties(ctx),
      listSites(ctx),
      listHomologations(ctx),
      listInvitations(ctx),
    ]);
  const aiOn = aiAvailable();
  const aiFlags = Object.fromEntries(
    (
      await db.organization.findMany({
        where: { id: { in: orgs.map((o) => o.id) } },
        select: { id: true, aiAssistEnabled: true },
      })
    ).map((o) => [o.id, o.aiAssistEnabled]),
  );
  const homologation = new Map(homologations.map((h) => [h.id, h.state]));
  const profiles = Object.fromEntries(
    await Promise.all(
      orgs.map(
        async (o) => [o.id, await getCompanyProfile(ctx, o.id)] as const,
      ),
    ),
  );

  return (
    <div className="space-y-8">
      <PageHeader title="Mi organización" description="Los datos de tu organización, sus vínculos con mandantes o contratistas y las personas que la administran." />

      {orgs.length === 0 && (
        <EmptyState icon={Building2} title="Tu cuenta aún no está asociada a una organización">
          <p>Cuando un administrador te invite, aquí verás los datos de tu organización, sus faenas y sus vínculos.</p>
        </EmptyState>
      )}

      {orgs.map((org) => {
        const role = ctx.memberships.find(
          (m) => m.organizationId === org.id,
        )?.role;
        const links = counterparties.filter(
          (c) => c.myOrganizationId === org.id,
        );
        return (
          <section
            key={org.id}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div>
              <h2 className="text-lg font-semibold">{org.legalName}</h2>
              <p className="text-sm text-slate-500">
                RUT {org.rut} · {orgTypeLabel(org)}
                {role ? ` · Tu rol: ${roleLabel[role]}` : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/mi-empresa/documentos?org=${org.id}`}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white"
              >
                Documentos legales de la empresa
              </Link>
            </div>
            {role === "ORG_ADMIN" && aiOn && org.kind === "CONTRATISTA" && (
              <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 text-sm">
                <h3 className="font-medium">Ayuda de IA para documentos</h3>
                <p className="mt-1 text-slate-600">
                  {aiFlags[org.id] ? "Activada." : "Desactivada."} Si la
                  activas, quienes cargan documentos pueden pedir que la IA
                  sugiera fechas de emisión y vencimiento. La IA nunca aprueba
                  ni rechaza: una persona confirma. Cada uso queda registrado.
                </p>
                <ActionForm
                  action={aiToggleAction}
                  submitLabel={aiFlags[org.id] ? "Desactivar" : "Activar"}
                  className="mt-2"
                >
                  <input type="hidden" name="organizationId" value={org.id} />
                  <input
                    type="hidden"
                    name="enabled"
                    value={aiFlags[org.id] ? "0" : "1"}
                  />
                </ActionForm>
              </div>
            )}
            {role === "ORG_ADMIN" ? (
              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className="font-medium">Datos de la empresa</h3>
                <p className="mt-1 mb-4 text-sm text-slate-500">
                  Con estos datos calculamos qué documentos corresponden a tu
                  empresa. Lo que no sepas, déjalo en «No sé todavía».
                </p>
                <ProfileForm
                  organizationId={org.id}
                  profile={profiles[org.id]}
                />
              </div>
            ) : null}
            <div>
              <h3 className="text-sm font-medium text-slate-700">
                {org.kind === "MANDANTE"
                  ? "Contratistas vinculadas"
                  : "Mandantes con las que trabajas"}
              </h3>
              <Invitations
                orgId={org.id}
                kind={org.kind}
                isAdmin={role === "ORG_ADMIN"}
                invitations={invitations}
              />
              {links.length === 0 ? (
                <p className="mt-1 text-sm text-slate-600">
                  Sin vínculos todavía.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {links.map((l) => (
                    <li
                      key={l.relationshipId}
                      className="flex flex-wrap items-center justify-between gap-2 py-1"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        {homologation.has(l.relationshipId) && (
                          <Link
                            href={`/homologacion/${l.relationshipId}`}
                            title="Ver homologación"
                          >
                            <HabilitationBadge
                              state={homologation.get(l.relationshipId)!}
                            />
                          </Link>
                        )}
                        {l.organization.legalName}
                        <span className="text-slate-500">
                          {" "}
                          · RUT {l.organization.rut} ·{" "}
                          {relationshipStatusLabel[l.status]}
                        </span>
                      </span>
                      {org.kind === "CONTRATISTA" ? (
                        <span className="flex items-center gap-2 text-slate-500">
                          {l.sharesCompanyBook
                            ? "Ve tus documentos legales"
                            : "No ve tus documentos legales"}
                          {role === "ORG_ADMIN" && (
                            <ActionForm
                              action={shareBookAction}
                              submitLabel={
                                l.sharesCompanyBook
                                  ? "Dejar de compartir"
                                  : "Autorizar"
                              }
                              className="inline"
                            >
                              <input
                                type="hidden"
                                name="relationshipId"
                                value={l.relationshipId}
                              />
                              <input
                                type="hidden"
                                name="share"
                                value={l.sharesCompanyBook ? "0" : "1"}
                              />
                            </ActionForm>
                          )}
                        </span>
                      ) : l.sharesCompanyBook ? (
                        <Link
                          href={`/mi-empresa/documentos?org=${l.organization.id}`}
                          className="text-blue-700 underline"
                        >
                          Ver documentos legales
                        </Link>
                      ) : (
                        <span className="text-slate-400">
                          Aún no comparte sus documentos
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      })}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Faenas</h2>
        {sites.length === 0 ? (
          <p className="mt-1 text-sm text-slate-600">
            No hay faenas visibles para tu empresa.
          </p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {sites.map((s) => (
              <li key={s.id}>
                {s.name}
                <span className="text-slate-500">
                  {" "}
                  · {s.mandante.legalName} ·{" "}
                  {[s.commune, s.region].filter(Boolean).join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
