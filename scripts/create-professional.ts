// Crea (o asigna el rol a) un integrante del equipo: prevencionista o abogado.
// Ellos revisan y aprueban los documentos en /equipo. No muestra la contraseña.
// Uso: PRO_EMAIL=... PRO_NAME="..." PRO_ROLE=PREVENCIONISTA|ABOGADO PRO_PASSWORD=... npm run team:create
import "dotenv/config";
import { db } from "../src/server/db";
import { hashPassword, passwordProblem } from "../src/server/auth/password";

async function main() {
  const email = process.env.PRO_EMAIL?.trim().toLowerCase();
  const name = process.env.PRO_NAME?.trim();
  const role = process.env.PRO_ROLE?.trim().toUpperCase();
  const password = process.env.PRO_PASSWORD ?? "";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Falta PRO_EMAIL válido.");
  if (!name || name.length < 2) throw new Error("Falta PRO_NAME.");
  if (role !== "PREVENCIONISTA" && role !== "ABOGADO") throw new Error("PRO_ROLE debe ser PREVENCIONISTA o ABOGADO.");
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    await db.user.update({ where: { id: existing.id }, data: { professionalRole: role } });
    await db.auditLog.create({ data: { actorUserId: existing.id, action: "PROFESSIONAL_ROLE_GRANTED", entityType: "User", entityId: existing.id, metadata: { role } } });
    return console.log(`La cuenta ya existía: ahora tiene el rol ${role} (su contraseña no cambió).`);
  }
  const problem = passwordProblem(password, email);
  if (problem) throw new Error(problem);
  const user = await db.user.create({ data: { email, name, passwordHash: await hashPassword(password), professionalRole: role } });
  await db.auditLog.create({ data: { actorUserId: user.id, action: "PROFESSIONAL_ROLE_GRANTED", entityType: "User", entityId: user.id, metadata: { role } } });
  console.log(`Integrante del equipo creado (${role}).`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
