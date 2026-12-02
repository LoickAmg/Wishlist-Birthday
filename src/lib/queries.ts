import "server-only";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb, schema } from "@/db";

/** Étiquette de cache des données publiques : invalidée à chaque modification. */
export const PUBLIC_TAG = "wishlist";

export async function getSettings() {
  "use cache";
  cacheTag(PUBLIC_TAG);
  cacheLife("hours");
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);
  if (row) return row;
  const [created] = await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing().returning();
  return created ?? (await db.select().from(schema.settings).limit(1))[0];
}

export async function getCategories() {
  "use cache";
  cacheTag(PUBLIC_TAG);
  cacheLife("hours");
  const db = await getDb();
  return db.select().from(schema.categories).orderBy(asc(schema.categories.sortOrder));
}

/** Données publiques : jamais les notes privées, jamais les items secrets. */
export async function getPublicItems() {
  "use cache";
  cacheTag(PUBLIC_TAG);
  cacheLife("hours");
  const db = await getDb();
  const rows = await db
    .select({
      id: schema.items.id,
      slug: schema.items.slug,
      title: schema.items.title,
      description: schema.items.description,
      categoryId: schema.items.categoryId,
      priceCents: schema.items.priceCents,
      priceMaxCents: schema.items.priceMaxCents,
      currency: schema.items.currency,
      status: schema.items.status,
      priority: schema.items.priority,
      attributes: schema.items.attributes,
    })
    .from(schema.items)
    .where(eq(schema.items.isSecret, false))
    .orderBy(asc(schema.items.sortOrder), desc(schema.items.priority), desc(schema.items.createdAt));

  const ids = rows.map((r) => r.id);
  const [images, links] = ids.length
    ? await Promise.all([
        db.select().from(schema.itemImages).where(inArray(schema.itemImages.itemId, ids)).orderBy(asc(schema.itemImages.position)),
        db
          .select({
            itemId: schema.itemSources.itemId,
            priceCents: schema.itemSources.priceCents,
            priceMaxCents: schema.itemSources.priceMaxCents,
            currency: schema.itemSources.currency,
            url: schema.itemSources.url,
            name: schema.sources.name,
            kind: schema.sources.kind,
          })
          .from(schema.itemSources)
          .innerJoin(schema.sources, eq(schema.sources.id, schema.itemSources.sourceId))
          .where(inArray(schema.itemSources.itemId, ids)),
      ])
    : [[], []];

  return rows.map((r) => ({
    ...r,
    images: images.filter((i) => i.itemId === r.id).map((i) => ({ url: i.url, alt: i.alt })),
    // Les contacts restent privés : seul leur prénom ou nom est montré, jamais le téléphone.
    sources: links
      .filter((l) => l.itemId === r.id)
      .map((l) => ({ name: l.name, kind: l.kind, url: l.kind === "contact" ? null : l.url, priceCents: l.priceCents, priceMaxCents: l.priceMaxCents, currency: l.currency })),
  }));
}

export type PublicItem = Awaited<ReturnType<typeof getPublicItems>>[number];

export async function getAdminItems() {
  const db = await getDb();
  const rows = await db.select().from(schema.items).orderBy(asc(schema.items.sortOrder), desc(schema.items.createdAt));
  const images = await db.select().from(schema.itemImages).orderBy(asc(schema.itemImages.position));
  return rows.map((r) => ({ ...r, cover: images.find((i) => i.itemId === r.id)?.url ?? null }));
}

export async function getAdminItem(id: string) {
  const db = await getDb();
  const [item] = await db.select().from(schema.items).where(eq(schema.items.id, id)).limit(1);
  if (!item) return null;
  const [images, links, reservations] = await Promise.all([
    db.select().from(schema.itemImages).where(eq(schema.itemImages.itemId, id)).orderBy(asc(schema.itemImages.position)),
    db.select().from(schema.itemSources).where(eq(schema.itemSources.itemId, id)),
    db
      .select()
      .from(schema.reservations)
      .where(eq(schema.reservations.itemId, id))
      .orderBy(desc(schema.reservations.createdAt)),
  ]);
  return { item, images, links, reservations };
}

export async function getSources() {
  const db = await getDb();
  return db.select().from(schema.sources).orderBy(desc(schema.sources.lastUsedAt));
}

/** Valeurs connues par catégorie, la plus utilisée et la plus récente en premier. */
export async function getProfileAttributes() {
  const db = await getDb();
  return db
    .select()
    .from(schema.profileAttributes)
    .orderBy(desc(schema.profileAttributes.lastUsedAt), desc(schema.profileAttributes.uses));
}
