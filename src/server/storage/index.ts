import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { db } from "../db";

/**
 * Almacenamiento PRIVADO de documentos.
 * - Desarrollo: carpeta local (.storage/), fuera de /public.
 * - Producción: bucket privado compatible con S3 (p. ej. Supabase Storage) si tiene sus claves;
 *   si no, dentro de la propia base de datos (tabla stored_files).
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

class S3Storage implements Storage {
  private client: S3Client;
  constructor(private bucket: string) {
    this.client = new S3Client({
      region: process.env.S3_REGION ?? "auto",
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
    });
  }
  async put(key: string, data: Buffer, contentType: string) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: data,
        ContentType: contentType,
        // Nunca sobrescribir (las claves ya son aleatorias). Algunos proveedores no lo soportan: S3_CONDITIONAL_PUT=0.
        ...(process.env.S3_CONDITIONAL_PUT === "0" ? {} : { IfNoneMatch: "*" }),
      }),
    );
  }
  async get(key: string) {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await res.Body!.transformToByteArray());
  }
}

// shortcut: los archivos viven en Postgres (plan gratuito de Supabase: 500 MB en total); al acercarse al límite, configurar S3_ACCESS_KEY_ID/S3_SECRET_ACCESS_KEY y migrar.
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
  if (process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) {
    instance = new S3Storage(process.env.S3_BUCKET);
  } else if (process.env.VERCEL || process.env.STORAGE === "db") {
    instance = new DbStorage();
  } else {
    instance = new LocalStorage(process.env.STORAGE_DIR ?? path.join(process.cwd(), ".storage"));
  }
  return instance;
}
