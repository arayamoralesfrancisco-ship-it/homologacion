import "server-only";
import bcrypt from "bcryptjs";

const COST = 12;

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

/** Hash fijo para comparar cuando el correo no existe y no revelar por tiempo de respuesta si existe. */
export const DUMMY_HASH = "$2b$12$b3xP4S8VX4LLBluo18JXq.qQLugOWvpWCzcFAsKe4iH0cPkYEhD7K";

const COMMON = ["123456789012", "contraseña123", "password1234", "qwertyuiop12", "homologacion", "administrador"];

/** Reglas para contraseñas nuevas: largas y no evidentes. Devuelve el problema o null. */
export function passwordProblem(pw: string, email?: string) {
  if (pw.length < 12) return "La contraseña debe tener al menos 12 caracteres.";
  if (pw.length > 200) return "La contraseña es demasiado larga.";
  const lower = pw.toLowerCase();
  if (COMMON.some((c) => lower.includes(c))) return "La contraseña es demasiado común.";
  const local = email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return "La contraseña no debe contener tu correo.";
  if (new Set(pw).size < 5) return "La contraseña tiene muy pocos caracteres distintos.";
  return null;
}
