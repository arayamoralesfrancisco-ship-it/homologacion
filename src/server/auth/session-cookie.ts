import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "./session";

/** Deja la sesión en una cookie httpOnly. Fuera de los archivos "use server" para que no sea una acción invocable. */
export async function setSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}
