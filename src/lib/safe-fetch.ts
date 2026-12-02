import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** Refuse les adresses internes : le serveur ne doit pas servir de relais vers son propre réseau (SSRF). */
function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::") return true;
    if (v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? isPrivateAddress(mapped[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Lien invalide : colle une adresse complète qui commence par https://");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Seuls les liens http et https sont acceptés.");
  if (url.username || url.password) throw new Error("Lien refusé.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (addresses.length === 0) throw new Error("Ce site est introuvable. Vérifie le lien.");
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new Error("Lien refusé : adresse interne.");
  return url;
}

/**
 * Récupère une page publique : 3 redirections au maximum, 8 s, 3 Mo.
 * Chaque redirection est revérifiée.
 */
export async function safeFetch(raw: string, accept = "text/html,application/xhtml+xml"): Promise<{ url: URL; body: Buffer; contentType: string }> {
  let url = await assertPublicUrl(raw);
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        accept,
        "accept-language": "fr-FR,fr;q=0.9,en;q=0.7",
        "user-agent": "Mozilla/5.0 (compatible; WishlistPreview/1.0)",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Redirection invalide.");
      url = await assertPublicUrl(new URL(loc, url).toString());
      continue;
    }
    if (!res.ok) throw new Error(`Le site a répondu ${res.status}. Certains sites bloquent la lecture automatique : remplis les champs à la main.`);
    const max = 3 * 1024 * 1024;
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > max) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }
    return { url, body: Buffer.concat(chunks), contentType: res.headers.get("content-type") ?? "" };
  }
  throw new Error("Trop de redirections.");
}
