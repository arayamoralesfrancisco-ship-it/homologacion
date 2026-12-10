"use client";

const MAX = 4 * 1024 * 1024;
const MB = (n: number) => (n / 1024 / 1024).toFixed(1).replace(".", ",");

/**
 * Selector de archivo que reduce las fotos pesadas (típicas del celular) a JPEG de menos de 4 MB
 * antes de enviarlas, y avisa de inmediato si un PDF supera el límite.
 */
// shortcut: los PDF de más de 4 MB siguen sin poder cargarse; requiere subida directa al almacenamiento privado (S3) cuando esté configurado.
export function FileInput({ name, accept, required = true }: { name: string; accept: string; required?: boolean }) {
  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.setCustomValidity("");
    if (!file || file.size <= MAX) return;
    if (!file.type.startsWith("image/")) {
      input.setCustomValidity(`El archivo pesa ${MB(file.size)} MB y el máximo es 4 MB. Escanéalo en menor resolución o en blanco y negro.`);
      input.reportValidity();
      return;
    }
    try {
      const small = await shrink(file);
      const dt = new DataTransfer();
      dt.items.add(small);
      input.files = dt.files;
    } catch {
      input.setCustomValidity(`La foto pesa ${MB(file.size)} MB y no se pudo reducir. Tómala con menor resolución (máximo 4 MB).`);
      input.reportValidity();
    }
  }
  return <input name={name} type="file" required={required} accept={accept} onChange={onChange} className="mt-1 block w-full text-sm" />;
}

async function shrink(file: File): Promise<File> {
  const img = await createImageBitmap(file);
  for (const side of [3000, 2400, 1800, 1400]) {
    const scale = Math.min(1, side / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (blob && blob.size <= MAX) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  }
  throw new Error("no se pudo reducir");
}
