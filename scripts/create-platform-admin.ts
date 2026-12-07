// Crea (o promueve) al primer administrador de la plataforma. Sirve también en producción,
// donde el seed de demostración está bloqueado. No muestra la contraseña.
// Uso: ADMIN_EMAIL=... ADMIN_NAME="..." ADMIN_PASSWORD=... npm run admin:create
import "dotenv/config";
import { db } from "../src/server/db";
import { hashPassword, passwordProblem } from "../src/server/auth/password";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_NAME?.trim();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Falta ADMIN_EMAIL válido.");
  if (!name || name.length < 2) throw new Error("Falta ADMIN_NAME.");
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.isPlatformAdmin) return console.log("La cuenta ya es administradora de la plataforma; no hay cambios.");
    await db.user.update({ where: { id: existing.id }, data: { isPlatformAdmin: true } });
    await db.auditLog.create({ data: { actorUserId: existing.id, action: "PLATFORM_ADMIN_GRANTED", entityType: "User", entityId: existing.id } });
    console.log("La cuenta ya existía: ahora es administradora de la plataforma (su contraseña no cambió).");
    return;
  }
  const problem = passwordProblem(password, email);
  if (problem) throw new Error(problem);
  const user = await db.user.create({ data: { email, name, passwordHash: await hashPassword(password), isPlatformAdmin: true } });
  await db.auditLog.create({ data: { actorUserId: user.id, action: "PLATFORM_ADMIN_GRANTED", entityType: "User", entityId: user.id } });
  console.log("Administrador de la plataforma creado. Ingrese y active la verificación en dos pasos.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
