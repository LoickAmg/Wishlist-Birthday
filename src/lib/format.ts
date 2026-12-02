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
