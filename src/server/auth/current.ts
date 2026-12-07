import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, validateSession } from "./session";
import { getAccessContext } from "../access";

/** Persona con sesión vigente, o null. Se calcula una vez por solicitud. */
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return validateSession(token);
});

/** Para páginas privadas: exige sesión y devuelve la persona y su contexto de acceso. */
export const requireAccess = cache(async () => {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const ctx = await getAccessContext(user.id);
  // Opcional (REQUIRE_ADMIN_MFA=1): los administradores deben activar la verificación en dos pasos.
  if (process.env.REQUIRE_ADMIN_MFA === "1" && !user.mfaEnabledAt && isAdmin(user, ctx)) {
    const path = (await headers()).get("x-pathname") ?? "";
    if (!path.startsWith("/cuenta")) redirect("/cuenta?mfa=requerida");
  }
  return { user, ctx };
});

export function isAdmin(user: { isPlatformAdmin: boolean }, ctx: { memberships: { role: string }[] }) {
  return user.isPlatformAdmin || ctx.memberships.some((m) => m.role === "ORG_ADMIN");
}
