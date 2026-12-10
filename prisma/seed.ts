// Datos de demostración. SOLO para desarrollo y pruebas: se niega a correr en producción.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const url = process.env.DATABASE_URL ?? "";
if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") {
  throw new Error("El seed de demostración no se ejecuta en producción.");
}
if (!/localhost|127\.0\.0\.1/.test(url) && process.env.ALLOW_DEMO_SEED !== "1") {
  throw new Error("La base no es local. Define ALLOW_DEMO_SEED=1 si de verdad es un ambiente de pruebas.");
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const PASSWORD = process.env.DEMO_PASSWORD ?? "Demo-Homologacion-2026";

async function main() {
  const existing = await db.organization.count();
  if (existing > 0) {
    console.log("La base ya tiene datos; no se cargó la demostración.");
    return;
  }
  const passwordHash = await bcrypt.hash(PASSWORD, 12);

  const minera = await db.organization.create({ data: { kind: "MANDANTE", legalName: "Minera Andes Demo SpA", rut: "76.000.001-1" } });
  const energia = await db.organization.create({ data: { kind: "MANDANTE", legalName: "Energía Pacífico Demo S.A.", rut: "76.000.002-K" } });
  const montajes = await db.organization.create({ data: { kind: "CONTRATISTA", legalName: "Montajes Norte Demo Ltda.", rut: "77.000.001-5" } });
  const aseo = await db.organization.create({ data: { kind: "CONTRATISTA", legalName: "Servicios Aseo Demo SpA", rut: "77.000.002-3" } });

  const users = [
    { email: "admin.minera@demo.cl", name: "Carla Rojas", org: minera.id, role: "ORG_ADMIN" as const },
    { email: "evaluador.minera@demo.cl", name: "Pedro Soto", org: minera.id, role: "EVALUADOR" as const },
    { email: "admin.energia@demo.cl", name: "Laura Díaz", org: energia.id, role: "ORG_ADMIN" as const },
    { email: "admin.montajes@demo.cl", name: "Jorge Muñoz", org: montajes.id, role: "ORG_ADMIN" as const },
    { email: "docs.montajes@demo.cl", name: "Ana Pérez", org: montajes.id, role: "ENCARGADO_DOCUMENTAL" as const },
    { email: "admin.aseo@demo.cl", name: "Rosa Vega", org: aseo.id, role: "ORG_ADMIN" as const },
  ];
  for (const u of users) {
    await db.user.create({
      data: {
        email: u.email,
        name: u.name,
        passwordHash,
        memberships: { create: { organizationId: u.org, role: u.role } },
      },
    });
  }

  // Administrador de la plataforma (sin empresa): crea empresas y vínculos.
  await db.user.create({ data: { email: "plataforma@demo.cl", name: "Admin Plataforma", passwordHash, isPlatformAdmin: true } });
  // Equipo de Homologa Prevención: revisan y aprueban los documentos en la app.
  await db.user.createMany({
    data: [
      { email: "prevencionista@demo.cl", name: "Paula Prevencionista", passwordHash, professionalRole: "PREVENCIONISTA" },
      { email: "abogado@demo.cl", name: "Andrés Abogado", passwordHash, professionalRole: "ABOGADO" },
    ],
  });

  // Montajes trabaja para ambas mandantes; Aseo solo para Minera.
  const relMM = await db.contractorRelationship.create({ data: { mandanteId: minera.id, contratistaId: montajes.id } });
  const relEM = await db.contractorRelationship.create({ data: { mandanteId: energia.id, contratistaId: montajes.id } });
  const relMA = await db.contractorRelationship.create({ data: { mandanteId: minera.id, contratistaId: aseo.id } });

  const rajo = await db.site.create({ data: { mandanteId: minera.id, name: "Faena Rajo Norte", region: "Antofagasta", commune: "Calama" } });
  const planta = await db.site.create({ data: { mandanteId: minera.id, name: "Planta Concentradora", region: "Antofagasta", commune: "Sierra Gorda" } });
  const central = await db.site.create({ data: { mandanteId: energia.id, name: "Central Costa", region: "Valparaíso", commune: "Quintero" } });

  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  await db.contract.create({
    data: {
      relationshipId: relMM.id, mandanteId: minera.id, contratistaId: montajes.id,
      code: "MA-2026-014", title: "Montaje estructural chancador", status: "VIGENTE",
      startDate: d("2026-03-01"), endDate: d("2027-02-28"),
      sites: { create: [{ siteId: rajo.id }, { siteId: planta.id }] },
    },
  });
  await db.contract.create({
    data: {
      relationshipId: relEM.id, mandanteId: energia.id, contratistaId: montajes.id,
      code: "EP-2026-003", title: "Mantención de calderas", status: "VIGENTE",
      startDate: d("2026-06-01"), endDate: d("2026-12-31"),
      sites: { create: [{ siteId: central.id }] },
    },
  });
  await db.contract.create({
    data: {
      relationshipId: relMA.id, mandanteId: minera.id, contratistaId: aseo.id,
      code: "MA-2026-021", title: "Aseo industrial campamento", status: "BORRADOR",
      sites: { create: [{ siteId: planta.id }] },
    },
  });

  console.log("Datos de demostración cargados. Cuentas (misma contraseña para todas):");
  for (const u of users) console.log(`  ${u.email}`);
  console.log("  plataforma@demo.cl (administrador de la plataforma)");
  console.log("  prevencionista@demo.cl y abogado@demo.cl (equipo que revisa y aprueba documentos)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
