import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./security";
import { sniffImage } from "./image-sniff";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Enregistre une image envoyée par l'admin.
 * Production : Vercel Blob (BLOB_READ_WRITE_TOKEN). Local : public/uploads.
 */
export async function storeImage(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("Image trop lourde : 5 Mo au maximum.");
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(buf);
  if (!kind) throw new Error("Format non reconnu : JPEG, PNG, WebP, AVIF ou GIF uniquement.");
  const name = `items/${Date.now()}-${randomToken(8)}.${kind.ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(name, buf, { access: "public", contentType: kind.mime });
    return blob.url;
  }
  if (process.env.VERCEL) throw new Error("Stockage non configuré : ajoute Vercel Blob au projet.");
  const dir = path.join(process.cwd(), "public", "uploads", "items");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(process.cwd(), "public", "uploads", name), buf);
  return `/uploads/${name}`;
}
