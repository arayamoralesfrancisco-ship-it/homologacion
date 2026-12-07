// Importa el Excel del checklist legal al catálogo.
// Uso: npm run catalog:import [-- ruta/al/archivo.xlsx]
import "dotenv/config";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { importCatalog } from "../src/server/catalog/import";
import { db } from "../src/server/db";

const path = process.argv[2] ?? "docs/insumos/Checklist_legal_ingreso_trabajador_y_documentos_legales.xlsx";

importCatalog(readFileSync(path), basename(path))
  .then((r) => {
    console.log(r.status === "sin_cambios" ? "Este archivo ya estaba importado; no hubo cambios." : "Importación completada.");
    console.log(`  Requisitos de ingreso: ${r.counts.checklist} · Documentos de empresa: ${r.counts.documents}`);
    console.log(`  Fuentes: ${r.counts.sources} · Notas: ${r.counts.notes}`);
    console.log(`  Nuevos: ${r.requirements.created} · Con versión nueva: ${r.requirements.newVersions} · Sin cambios: ${r.requirements.unchanged}`);
    console.log(`  Estado de las versiones creadas: ${r.approval}`);
  })
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
