/** Devises sans centimes affichés (FCFA). */
const ZERO_DECIMAL = new Set(["XOF", "XAF", "JPY"]);

export function formatPrice(cents: number | null | undefined, currency = "XOF"): string | null {
  if (cents == null) return null;
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
      maximumFractionDigits: ZERO_DECIMAL.has(currency) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

/** « 189,90 » ou « 25 000 » → centimes. */
export function parsePrice(input: string | null | undefined): number | null {
  if (!input) return null;
  const cleaned = input.replace(/\s| | /g, "").replace(",", ".").replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/** Deux saisies → fourchette en centimes ; le haut n'est gardé que s'il dépasse le bas. */
export function parseRange(min: string | null | undefined, max: string | null | undefined): { priceCents: number | null; priceMaxCents: number | null } {
  const lo = parsePrice(min);
  const hi = parsePrice(max);
  if (lo == null) return { priceCents: hi, priceMaxCents: null };
  return { priceCents: lo, priceMaxCents: hi != null && hi > lo ? hi : null };
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const STATUS_LABEL = {
  disponible: "Disponible",
  reserve: "Réservé",
  offert: "Déjà offert",
} as const;

function formatAmount(cents: number, currency: string): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: ZERO_DECIMAL.has(currency) ? 0 : 2 }).format(cents / 100);
}

/** Prix unique (« 9 000 F CFA ») ou fourchette (« de 8 000 à 9 000 F CFA »). */
export function formatRange(min: number | null | undefined, max: number | null | undefined, currency = "XOF"): string | null {
  if (min == null) return max == null ? null : `jusqu'à ${formatPrice(max, currency)}`;
  if (max == null || max <= min) return formatPrice(min, currency);
  return `de ${formatAmount(min, currency)} à ${formatPrice(max, currency)}`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type PricedSource = { priceCents: number | null; priceMaxCents: number | null; currency: string | null };
type Priced = { priceCents: number | null; priceMaxCents: number | null; currency: string; sources: PricedSource[] };

/**
 * Prix affiché d'un item : sa propre fourchette, sinon celle qui couvre toutes ses sources
 * (du moins cher au plus cher, dans la devise de la première source chiffrée).
 */
export function displayPrice(item: Priced): string | null {
  const own = formatRange(item.priceCents, item.priceMaxCents, item.currency);
  if (own) return capitalize(own);
  const priced = item.sources.filter((s) => s.priceCents != null);
  if (!priced.length) return null;
  const currency = priced[0].currency ?? item.currency;
  const same = priced.filter((s) => (s.currency ?? item.currency) === currency);
  const min = Math.min(...same.map((s) => s.priceCents!));
  const max = Math.max(...same.map((s) => Math.max(s.priceCents!, s.priceMaxCents ?? 0)));
  return capitalize(formatRange(min, max, currency)!);
}

/** Lien de recherche pour trouver l'item soi-même (titre + marque si connue). */
export function searchUrl(title: string, attributes?: Record<string, string> | null): string {
  const brand = attributes?.marque && !title.toLowerCase().includes(attributes.marque.toLowerCase()) ? ` ${attributes.marque}` : "";
  return `https://www.google.com/search?q=${encodeURIComponent(`${title}${brand}`)}`;
}
