/**
 * Ajoute des items en lot depuis un fichier JSON (modèle : import/exemple.json).
 *
 *   npm run items:import -- import/items.json            → aperçu, rien n'est écrit
 *   npm run items:import -- import/items.json --ecrire   → écrit dans la base locale (PGlite)
 *   npm run items:import -- import/items.json --prod --ecrire
 *        → écrit en production : lit DATABASE_URL, BLOB_READ_WRITE_TOKEN (et pour rafraîchir le site :
 *          NEXT_PUBLIC_SITE_URL, CRON_SECRET) dans .env.production.local, jamais versionné.
 *
 * Même logique que l'admin : sources retrouvées par leur nom ou créées, attributs appris par catégorie,
 * photos réduites à 1600 px en WebP. Un item dont le titre existe déjà est ignoré (relance sans doublon),
 * sauf avec --completer : ses prix, description et note privée sont mis à jour, ses photos ajoutées à la suite
 * des siennes, et ses sources reliées ou mises à jour (prix, fourchette, lien).
 */
import { loadEnvConfig } from "@next/env";

const args = process.argv.slice(2);
const PROD = args.includes("--prod");
const WRITE = args.includes("--ecrire");
/** Item déjà en ligne : ajoute ses nouvelles photos au lieu de l'ignorer. */
const COMPLETE = args.includes("--completer");
const file = args.find((a) => !a.startsWith("--"));
loadEnvConfig(process.cwd(), !PROD);

import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, ilike, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { createDb } from "../src/db/client";
import * as schema from "../src/db/schema";
import { parseRange, slugify } from "../src/lib/format";
import { sniffImage } from "../src/lib/image-sniff";

const source = z.object({
  nom: z.string().trim().min(1).max(80),
  type: z.enum(["site", "contact", "magasin"]).default("site"),
  /** Adresse du site ou de la page du magasin (source réutilisable). */
  url: z.string().trim().url().max(500).optional(),
  /** Téléphone d'un contact : jamais affiché sur le site public. */
  telephone: z.string().trim().max(40).optional(),
  /** Lien direct vers le produit chez cette source. */
  lien: z.string().trim().url().max(1000).optional(),
  prix: z.union([z.string(), z.number()]).optional(),
  /** Haut de la fourchette (« de 2 500 à 4 000 selon le modèle »). */
  prixMax: z.union([z.string(), z.number()]).optional(),
  devise: z.string().length(3).optional(),
  note: z.string().max(300).optional(),
});

const entry = z.object({
  titre: z.string().trim().min(1).max(140),
  description: z.string().max(2000).default(""),
  /** Slug ou nom de catégorie : chaussures, vetements, accessoires, tech, jeux, livres, parfums, maison, experiences, abonnements, autre. */
  categorie: z.string().optional(),
  prix: z.union([z.string(), z.number()]).optional(),
  prixMax: z.union([z.string(), z.number()]).optional(),
  devise: z.string().length(3).optional(),
  /** 1 = sympa, 2 = envie, 3 = coup de cœur. */
  envie: z.number().int().min(1).max(3).default(2),
  attributs: z.record(z.string().max(60), z.string().max(120)).default({}),
  /** Chemins de photos sur ce PC (absolus ou relatifs au fichier JSON). */
  photos: z.array(z.string()).max(12).default([]),
  /** Liens d'images déjà en ligne. */
  imagesLiens: z.array(z.string().url()).max(12).default([]),
  sources: z.array(source).max(10).default([]),
  notesPrivees: z.string().max(4000).default(""),
  secret: z.boolean().default(false),
});

const str = (v: string | number | undefined) => (v == null ? null : String(v));
const range = (min?: string | number, max?: string | number) => parseRange(str(min), str(max));
type SourceEntry = z.infer<typeof source>;

/** Clé de comparaison d'un titre : minuscules, sans accents ni ponctuation, sans « s » final de chaque mot. */
const titleKey = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((w) => (w.length > 3 ? w.replace(/s$/, "") : w))
    .join(" ");

const masked = (u?: string) => (u ? u.replace(/\/\/[^@]*@/, "//•••@").replace(/\?.*$/, "") : "base locale (PGlite)");

async function storePhoto(absPath: string): Promise<string> {
  const original = await readFile(absPath);
  if (!sniffImage(original) && !/\.(heic|heif)$/i.test(absPath)) throw new Error(`pas une image reconnue : ${absPath}`);
  const buf = await sharp(original).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
  const name = `items/${Date.now()}-${randomBytes(6).toString("base64url")}.webp`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    return (await put(name, buf, { access: "public", contentType: "image/webp" })).url;
  }
  if (PROD) throw new Error("BLOB_READ_WRITE_TOKEN manquant pour envoyer les photos en production.");
  const out = path.join(process.cwd(), "public", "uploads", name);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, buf);
  return `/uploads/${name}`;
}

let openDb: unknown = null;

/** Ferme la connexion (postgres-js ou PGlite) : quitter avec process.exit la laisse ouverte et Node plante sous Windows. */
async function closeDb() {
  const client = (openDb as { $client?: { end?: () => Promise<void>; close?: () => Promise<void> } } | null)?.$client;
  await (client?.end?.() ?? client?.close?.())?.catch(() => undefined);
}

async function main() {
  if (!file) throw new Error("Indique le fichier : npm run items:import -- import/items.json");
  if (PROD && !process.env.DATABASE_URL) throw new Error("--prod : DATABASE_URL absent de .env.production.local.");
  const baseDir = path.dirname(path.resolve(file));
  const raw = JSON.parse(await readFile(file, "utf8"));
  const parsed = z.array(entry).safeParse(Array.isArray(raw) ? raw : raw.items);
  if (!parsed.success) {
    for (const i of parsed.error.issues.slice(0, 10)) console.error(`✗ item ${i.path.join(".")} : ${i.message}`);
    process.exit(1);
  }
  const list = parsed.data;

  const db = await createDb();
  openDb = db;
  const categories = await db.select().from(schema.categories);
  const allTitles = await db.select({ id: schema.items.id, title: schema.items.title }).from(schema.items);
  const [settings] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1));
  const defaultCurrency = settings?.defaultCurrency ?? "XOF";

  /** Source retrouvée par son nom (complétée si besoin) ou créée, puis reliée à l'item ; un lien existant est mis à jour. */
  const linkSource = async (itemId: string, s: SourceEntry) => {
    let [found] = await db.select().from(schema.sources).where(ilike(schema.sources.name, s.nom)).limit(1);
    if (!found) {
      [found] = await db.insert(schema.sources).values({ kind: s.type, name: s.nom, url: s.url ?? null, phone: s.telephone ?? null }).returning();
    } else if ((!found.url && s.url) || (!found.phone && s.telephone)) {
      await db
        .update(schema.sources)
        .set({ url: found.url ?? s.url ?? null, phone: found.phone ?? s.telephone ?? null })
        .where(eq(schema.sources.id, found.id));
    }
    await db.update(schema.sources).set({ lastUsedAt: new Date() }).where(eq(schema.sources.id, found.id));
    const values = { ...range(s.prix, s.prixMax), currency: s.devise ?? null, url: s.lien ?? null, note: s.note ?? "" };
    const [link] = await db
      .select()
      .from(schema.itemSources)
      .where(and(eq(schema.itemSources.itemId, itemId), eq(schema.itemSources.sourceId, found.id)))
      .limit(1);
    if (!link) {
      await db.insert(schema.itemSources).values({ itemId, sourceId: found.id, ...values });
      return "ajoutée";
    }
    // Mise à jour : seules les informations fournies remplacent l'existant.
    await db
      .update(schema.itemSources)
      .set({
        ...(s.prix != null || s.prixMax != null ? { priceCents: values.priceCents, priceMaxCents: values.priceMaxCents } : {}),
        ...(s.devise ? { currency: values.currency } : {}),
        ...(s.lien ? { url: values.url } : {}),
        ...(s.note ? { note: values.note } : {}),
      })
      .where(and(eq(schema.itemSources.itemId, itemId), eq(schema.itemSources.sourceId, found.id)));
    return "mise à jour";
  };

  console.log(`Cible : ${masked(process.env.DATABASE_URL)} · ${list.length} item(s) · ${WRITE ? "ÉCRITURE" : "aperçu (ajoute --ecrire pour enregistrer)"}\n`);

  let added = 0;
  let completed = 0;
  for (const it of list) {
    const cat = it.categorie
      ? categories.find((c) => c.slug === slugify(it.categorie!) || c.name.toLowerCase() === it.categorie!.toLowerCase())
      : undefined;
    const photos = it.photos.map((p) => path.resolve(baseDir, p));
    const problems: string[] = [];
    if (it.categorie && !cat) problems.push(`catégorie inconnue « ${it.categorie} »`);
    for (const p of photos) {
      try {
        await readFile(p);
      } catch {
        problems.push(`photo introuvable : ${p}`);
      }
    }
    // Doublon : même titre à la casse, aux accents, à la ponctuation et aux pluriels près (« Vans classique » = « Vans classiques »).
    const key = titleKey(it.titre);
    const existing = allTitles.find((t) => titleKey(t.title) === key);
    if (existing && existing.title !== it.titre) console.log(`  (« ${it.titre} » correspond à « ${existing.title} » déjà en ligne)`);

    const summary = [
      cat?.name ?? "sans catégorie",
      it.prix != null ? `${it.prix}${it.prixMax != null ? ` à ${it.prixMax}` : ""} ${it.devise ?? defaultCurrency}` : "sans prix",
      `${photos.length + it.imagesLiens.length} image(s)`,
      `${it.sources.length} source(s)`,
      it.secret ? "SECRET" : null,
    ].filter(Boolean);
    if (problems.length) {
      console.log(`✗ ${it.titre} : ${problems.join(" ; ")}`);
      continue;
    }
    if (existing) {
      const extra = photos.length + it.imagesLiens.length;
      const hasPrice = it.prix != null || it.prixMax != null;
      const changes = [
        hasPrice ? `prix ${it.prix ?? "?"}${it.prixMax != null ? ` à ${it.prixMax}` : ""}` : null,
        extra ? `${extra} image(s) en plus` : null,
        it.sources.length ? `${it.sources.length} source(s) à relier ou mettre à jour` : null,
        it.description.trim() ? "description" : null,
        it.notesPrivees ? "note privée ajoutée" : null,
      ].filter(Boolean);
      if (!COMPLETE || !changes.length) {
        console.log(`↷ ${it.titre} : existe déjà, ignoré${changes.length ? " (--completer pour le mettre à jour)" : ""}`);
        continue;
      }
      console.log(`${WRITE ? "~" : "·"} ${it.titre} : existe déjà → ${changes.join(", ")}`);
      if (!WRITE) continue;
      const [current] = await db.select({ notes: schema.items.privateNotes }).from(schema.items).where(eq(schema.items.id, existing.id));
      await db
        .update(schema.items)
        .set({
          ...(hasPrice ? range(it.prix, it.prixMax) : {}),
          ...(it.devise ? { currency: it.devise.toUpperCase() } : {}),
          ...(it.description.trim() ? { description: it.description.trim() } : {}),
          ...(it.notesPrivees ? { privateNotes: [current?.notes, it.notesPrivees].filter(Boolean).join("\n") } : {}),
          updatedAt: new Date(),
        })
        .where(eq(schema.items.id, existing.id));
      if (extra) {
        const [{ next }] = await db
          .select({ next: sql<number>`coalesce(max(${schema.itemImages.position}) + 1, 0)` })
          .from(schema.itemImages)
          .where(eq(schema.itemImages.itemId, existing.id));
        const more = [
          ...(await Promise.all(photos.map(async (p) => ({ url: await storePhoto(p), origin: "upload" as const })))),
          ...it.imagesLiens.map((url) => ({ url, origin: "lien" as const })),
        ];
        await db
          .insert(schema.itemImages)
          .values(more.map((img, i) => ({ itemId: existing.id, url: img.url, origin: img.origin, alt: it.titre, position: Number(next) + i })));
      }
      for (const src of it.sources) console.log(`    source ${src.nom} : ${await linkSource(existing.id, src)}`);
      completed++;
      continue;
    }
    console.log(`${WRITE ? "+" : "·"} ${it.titre} (${summary.join(", ")})`);
    if (!WRITE) continue;

    const images = [
      ...(await Promise.all(photos.map(async (p) => ({ url: await storePhoto(p), origin: "upload" as const })))),
      ...it.imagesLiens.map((url) => ({ url, origin: "lien" as const })),
    ];
    const attributes = Object.fromEntries(
      Object.entries(it.attributs)
        .map(([k, v]) => [k, v.trim()] as const)
        .filter(([, v]) => v),
    );
    let slug = slugify(it.titre) || "item";
    const [clash] = await db.select({ id: schema.items.id }).from(schema.items).where(eq(schema.items.slug, slug)).limit(1);
    if (clash) slug = `${slug}-${randomBytes(3).toString("hex")}`;
    const [{ min }] = await db.select({ min: sql<number>`coalesce(min(${schema.items.sortOrder}), 0)` }).from(schema.items);

    const [row] = await db
      .insert(schema.items)
      .values({
        slug,
        title: it.titre,
        description: it.description.trim(),
        categoryId: cat?.id ?? null,
        ...range(it.prix, it.prixMax),
        currency: (it.devise ?? defaultCurrency).toUpperCase(),
        priority: it.envie,
        isSecret: it.secret,
        privateNotes: it.notesPrivees,
        attributes,
        sortOrder: Number(min) - 1,
      })
      .returning({ id: schema.items.id });

    if (images.length) {
      await db.insert(schema.itemImages).values(images.map((img, position) => ({ itemId: row.id, url: img.url, origin: img.origin, alt: it.titre, position })));
    }

    for (const src of it.sources) await linkSource(row.id, src);

    if (cat) {
      for (const [key, value] of Object.entries(attributes)) {
        await db
          .insert(schema.profileAttributes)
          .values({ categoryId: cat.id, key, value })
          .onConflictDoUpdate({
            target: [schema.profileAttributes.categoryId, schema.profileAttributes.key, schema.profileAttributes.value],
            set: { uses: sql`${schema.profileAttributes.uses} + 1`, lastUsedAt: new Date() },
          });
      }
    }
    added++;
  }

  const done = `${added} item(s) ajouté(s)${completed ? `, ${completed} complété(s)` : ""}.`;
  console.log(`\n${WRITE ? done : "Aperçu terminé, rien n'a été écrit."}`);
  if (!WRITE || !(added + completed)) return;

  // Le site public garde la liste en cache : on lui demande de la relire.
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (PROD && site && process.env.CRON_SECRET) {
    const res = await fetch(`${site}/api/revalidate`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } }).catch(() => null);
    await res?.text().catch(() => "");
    if (res?.ok) console.log("Site public rafraîchi.");
    else console.log(`Rafraîchissement automatique impossible (${res?.status ?? "réseau"}) : ouvre un item dans /admin et clique Enregistrer.`);
  } else if (PROD) {
    console.log("Pour voir les items sur le site tout de suite : ouvre un item dans /admin et clique Enregistrer.");
  }
}

main()
  .catch((e) => {
    const cause = e instanceof Error && e.cause instanceof Error ? ` (${e.cause.message})` : "";
    console.error(`✗ ${e instanceof Error ? e.message : e}${cause}`);
    process.exitCode = 1;
  })
  .finally(closeDb);
