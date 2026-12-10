"use server";

import { redirect } from "next/navigation";
import { acceptInvitation, redeemPasswordReset } from "@/server/admin";
import { ValidationError } from "@/server/company";
import type { FormState } from "@/components/action-form";

export async function acceptInvitationAction(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  const confirm = fd.get("confirm");
  if (confirm !== null && confirm !== password) return { error: "Las contraseñas no coinciden." };
  try {
    await acceptInvitation(String(fd.get("token") ?? ""), { password, name: String(fd.get("name") ?? "") });
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  redirect("/login?listo=invitacion");
}

export async function resetPasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (fd.get("confirm") !== password) return { error: "Las contraseñas no coinciden." };
  try {
    await redeemPasswordReset(String(fd.get("token") ?? ""), password);
  } catch (e) {
    if (e instanceof ValidationError) return { error: e.message };
    throw e;
  }
  redirect("/login?listo=contrasena");
}
