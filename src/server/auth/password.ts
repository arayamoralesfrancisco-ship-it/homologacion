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
