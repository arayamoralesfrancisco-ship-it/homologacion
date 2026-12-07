import { execSync } from "node:child_process";

// Las pruebas usan SIEMPRE una base separada (TEST_DATABASE_URL), nunca la de desarrollo.
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://homolog:homolog@localhost:5432/homolog_test";
  if (!/_test\b|_test\?|\/test\b/.test(url)) throw new Error("TEST_DATABASE_URL debe apuntar a una base de pruebas (*_test).");
  process.env.DATABASE_URL = url;
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
}
