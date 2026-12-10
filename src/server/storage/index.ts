import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { get, put } from "@vercel/blob";
import { db } from "../db";

/** Tamaño máximo de un archivo subido por el equipo (límite de Vercel para el cuerpo de una petición). */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

/**
 * Almacenamiento PRIVADO de documentos.
 * - Desarrollo: carpeta local (.storage/), fuera de /public.
 * - Producción: almacenamiento privado de Vercel Blob (BLOB_READ_WRITE_TOKEN);
 *   si no está configurado, dentro de la propia base de datos (tabla stored_files).
 * Ningún archivo tiene URL pública: siempre se descarga a través de la aplicación, que autoriza.
 */
export interface Storage {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
}

class LocalStorage implements Storage {
  constructor(private root: string) {}
  private file(key: string) {
    const full = path.resolve(this.root, key);
    if (!full.startsWith(path.resolve(this.root) + path.sep)) throw new Error("Ruta de almacenamiento inválida");
    return full;
  }
  async put(key: string, data: Buffer) {
    const f = this.file(key);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, data, { flag: "wx" }); // nunca sobrescribe
  }
  async get(key: string) {
    return readFile(this.file(key));
  }
}

class BlobStorage implements Storage {
  async put(key: string, data: Buffer, contentType: string) {
    await put(key, data, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: false }); // nunca sobrescribe
  }
  async get(key: string) {
    const r = await get(key, { access: "private", useCache: false });
    if (!r?.stream) throw new Error("Archivo no encontrado en el almacenamiento");
    return Buffer.from(await new Response(r.stream).arrayBuffer());
  }
}

// Respaldo sin Blob configurado: los archivos viven en Postgres (en Supabase gratis, 500 MB en total).
export class DbStorage implements Storage {
  async put(key: string, data: Buffer, contentType: string) {
    await db.storedFile.create({ data: { key, data: new Uint8Array(data), contentType, sizeBytes: data.length } }); // la clave es única: nunca sobrescribe
  }
  async get(key: string) {
    const f = await db.storedFile.findUnique({ where: { key }, select: { data: true } });
    if (!f) throw new Error("Archivo no encontrado en el almacenamiento");
    return Buffer.from(f.data);
  }
}

let instance: Storage | null = null;

export function getStorage(): Storage {
  if (instance) return instance;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    instance = new BlobStorage();
  } else if (process.env.VERCEL || process.env.STORAGE === "db") {
    instance = new DbStorage();
  } else {
    instance = new LocalStorage(process.env.STORAGE_DIR ?? path.join(process.cwd(), ".storage"));
  }
  return instance;
}
