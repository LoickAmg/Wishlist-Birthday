import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./security";

const MAX_BYTES = 5 * 1024 * 1024;

/** Type réel du fichier, lu dans ses premiers octets (l'extension ne compte pas). */
function sniffImage(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (buf.subarray(4, 12).toString("ascii").startsWith("ftypavif")) return { ext: "avif", mime: "image/avif" };
  if (buf.subarray(0, 6).toString("ascii").startsWith("GIF8")) return { ext: "gif", mime: "image/gif" };
  return null;
}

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
