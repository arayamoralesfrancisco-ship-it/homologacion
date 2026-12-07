import { defineConfig } from "vitest/config";
import path from "node:path";
import os from "node:os";

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgresql://homolog:homolog@localhost:5432/homolog_test";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // "server-only" impide importar código de servidor en el navegador; en pruebas no aplica.
      "server-only": path.resolve(import.meta.dirname, "tests/server-only-stub.ts"),
    },
  },
  test: {
    environment: "node",
    env: {
      DATABASE_URL: testDatabaseUrl,
      TEST_DATABASE_URL: testDatabaseUrl,
      STORAGE_DIR: path.join(os.tmpdir(), "homologacion-test-storage"),
    },
    globalSetup: ["tests/global-setup.ts"],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
