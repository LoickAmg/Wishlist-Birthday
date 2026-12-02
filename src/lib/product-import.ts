import "server-only";
import { safeFetch } from "./safe-fetch";
import { CATEGORY_KEYWORDS } from "@/db/seed-data";

export type ImportedProduct = {
  title: string | null;
  description: string | null;
  images: string[];
  price: number | null;
  currency: string | null;
  siteName: string;
  url: string;
  categorySlug: string | null;
  brand: string | null;
};

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .trim();
}

function meta(html: string, key: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*>`,
    "i",
  );
  const tag = html.match(re)?.[0];
  const content = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return content ? decodeEntities(content) : null;
}

type Json = Record<string, unknown>;

function findProduct(node: unknown): Json | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const p = findProduct(n);
      if (p) return p;
    }
    return null;
  }
  const obj = node as Json;
  const type = obj["@type"];
  const types = Array.isArray(type) ? type : [type];
  if (types.includes("Product") || types.includes("ProductGroup")) return obj;
  if (obj["@graph"]) return findProduct(obj["@graph"]);
  return null;
}

function asImages(v: unknown): string[] {
  if (!v) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(asImages);
  if (typeof v === "object" && typeof (v as Json).url === "string") return [(v as Json).url as string];
  return [];
}

function guessCategory(text: string): string | null {
  const t = text.toLowerCase();
  let best: { slug: string; score: number } | null = null;
  for (const [slug, words] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = words.filter((w) => t.includes(w)).length;
    if (score > 0 && (!best || score > best.score)) best = { slug, score };
  }
  return best?.slug ?? null;
}

function prettySiteName(host: string): string {
  const h = host.replace(/^www\./, "");
  return h.charAt(0).toUpperCase() + h.slice(1);
}

/** Lit une page produit : Open Graph, puis données structurées Product (JSON-LD). */
export async function importProduct(rawUrl: string): Promise<ImportedProduct> {
  const { url, body } = await safeFetch(rawUrl);
  const html = body.toString("utf8");

  let product: Json | null = null;
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      product = findProduct(JSON.parse(m[1].trim()));
      if (product) break;
    } catch {
      /* bloc JSON-LD mal formé : on l'ignore */
    }
  }

  const offersRaw = product?.offers;
  const offer = (Array.isArray(offersRaw) ? offersRaw[0] : offersRaw) as Json | undefined;
  const priceRaw = offer?.price ?? offer?.lowPrice ?? meta(html, "product:price:amount") ?? meta(html, "og:price:amount");
  const price = priceRaw != null ? Number.parseFloat(String(priceRaw).replace(",", ".")) : NaN;
  const currency = (offer?.priceCurrency as string) ?? meta(html, "product:price:currency") ?? meta(html, "og:price:currency");

  const title =
    (typeof product?.name === "string" ? decodeEntities(product.name) : null) ??
    meta(html, "og:title") ??
    (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ? decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)![1]) : null);

  const description =
    (typeof product?.description === "string" ? decodeEntities(product.description) : null) ??
    meta(html, "og:description") ??
    meta(html, "description");

  const images = [...new Set([...asImages(product?.image), meta(html, "og:image"), meta(html, "twitter:image")]
    .filter((x): x is string => Boolean(x))
    .map((src) => {
      try {
        return new URL(src, url).toString();
      } catch {
        return null;
      }
    })
    .filter((x): x is string => Boolean(x) && /^https?:/.test(x!)))].slice(0, 6);

  const brandRaw = product?.brand;
  const brand =
    typeof brandRaw === "string" ? brandRaw : typeof (brandRaw as Json)?.name === "string" ? ((brandRaw as Json).name as string) : null;

  return {
    title: title?.slice(0, 160) ?? null,
    description: description?.slice(0, 1000) ?? null,
    images,
    price: Number.isFinite(price) ? price : null,
    currency: currency ? currency.toUpperCase().slice(0, 3) : null,
    siteName: meta(html, "og:site_name") ?? prettySiteName(url.hostname),
    url: url.toString(),
    categorySlug: guessCategory(`${title ?? ""} ${url.pathname}`),
    brand,
  };
}
