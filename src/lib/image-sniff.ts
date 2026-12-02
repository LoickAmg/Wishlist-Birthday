/** Type réel du fichier, lu dans ses premiers octets (l'extension ne compte pas). */
export function sniffImage(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (buf.subarray(4, 12).toString("ascii").startsWith("ftypavif")) return { ext: "avif", mime: "image/avif" };
  if (buf.subarray(0, 6).toString("ascii").startsWith("GIF8")) return { ext: "gif", mime: "image/gif" };
  return null;
}
