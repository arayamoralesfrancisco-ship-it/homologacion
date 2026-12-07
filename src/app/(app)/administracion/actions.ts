"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAccess } from "@/server/auth/current";
import { AccessDenied } from "@/server/access";
import { ValidationError } from "@/server/workers";
import {
  changeRole,
  createOrganization,
  createPasswordReset,
  createRelationship,
  inviteMember,
  removeMember,
  revokeInvitation,
  setRelationshipStatus,
} from "@/server/admin";
import { decideCatalogDraft } from "@/server/catalog/service";
import type { FormState } from "@/components/action-form";
import type {
  MemberRole,
  OrganizationKind,
  RelationshipStatus,
} from "@/generated/prisma/client";

export type LinkState = FormState & { link?: string };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

async function run<T extends FormState>(
  fn: () => Promise<T>,
): Promise<T | FormState> {
  try {
    const r = await fn();
    revalidatePath("/", "layout");
    return r;
  } catch (e) {
    if (e instanceof ValidationError || e instanceof AccessDenied)
      return { error: e.message };
    throw e;
  }
}

export async function inviteAction(
  _: LinkState,
  fd: FormData,
): Promise<LinkState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    const { token } = await inviteMember(ctx, {
      organizationId: String(fd.get("organizationId")),
      email: String(fd.get("email") ?? ""),
      name: String(fd.get("name") ?? ""),
      role: String(fd.get("role")) as MemberRole,
    });
    return {
      ok: "Invitación creada. Copia el enlace y envíaselo a la persona; vence en 7 días.",
      link: `${await origin()}/invitacion/${token}`,
    };
  });
}

export async function resetLinkAction(
  _: LinkState,
  fd: FormData,
): Promise<LinkState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    const { token } = await createPasswordReset(ctx, String(fd.get("userId")));
    return {
      ok: "Enlace creado. Envíaselo a la persona por un canal seguro; vence en 1 hora y sirve una vez.",
      link: `${await origin()}/restablecer/${token}`,
    };
  });
}

export async function changeRoleAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    await changeRole(
      ctx,
      String(fd.get("membershipId")),
      String(fd.get("role")) as MemberRole,
    );
    return { ok: "Rol actualizado." };
  });
}

export async function removeMemberAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    await removeMember(ctx, String(fd.get("membershipId")));
    return { ok: "Persona quitada de la empresa." };
  });
}

export async function revokeInvitationAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    await revokeInvitation(ctx, String(fd.get("invitationId")));
    return { ok: "Invitación anulada." };
  });
}

export async function createOrgAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    await createOrganization(ctx, {
      kind: String(fd.get("kind")) as OrganizationKind,
      legalName: String(fd.get("legalName") ?? ""),
      rut: String(fd.get("rut") ?? ""),
    });
    return { ok: "Empresa creada. Ahora invita a su administrador." };
  });
}

export async function createRelationshipAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    await createRelationship(
      ctx,
      String(fd.get("mandanteId")),
      String(fd.get("contratistaId")),
    );
    return { ok: "Vínculo creado." };
  });
}

export async function relationshipStatusAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    await setRelationshipStatus(
      ctx,
      String(fd.get("relationshipId")),
      String(fd.get("status")) as RelationshipStatus,
    );
    return { ok: "Estado actualizado." };
  });
}

export async function catalogDraftAction(
  _: FormState,
  fd: FormData,
): Promise<FormState> {
  const { ctx } = await requireAccess();
  return run(async () => {
    const approve = fd.get("decision") === "aprobar";
    const r = await decideCatalogDraft(ctx, {
      importRunId: String(fd.get("importRunId")),
      approve,
      note: String(fd.get("note") ?? ""),
    });
    return {
      ok: approve
        ? `Cambios aprobados: ${r.requirementVersions} requisitos y ${r.templateVersions} plantillas. Las nuevas asignaciones usarán esta versión.`
        : "Cambios descartados. El catálogo sigue igual.",
    };
  });
}
