/** Adresse publique du site, sans barre finale (tolère « https://…app/ » dans la variable). */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
