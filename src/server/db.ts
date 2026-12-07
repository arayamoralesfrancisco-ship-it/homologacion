import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Una sola conexión compartida por proceso (evita agotar conexiones en desarrollo).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Falta la variable DATABASE_URL");
  // En Vercel cada instancia abre pocas conexiones; el pooler de Supabase reparte el resto.
  const max = Number(process.env.DB_POOL_MAX ?? (process.env.VERCEL ? 3 : 10));
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max }) });
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
