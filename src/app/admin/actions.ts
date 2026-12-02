"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { PUBLIC_TAG } from "@/lib/queries";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { parseRange, slugify } from "@/lib/format";
import { importProduct, type ImportedProduct } from "@/lib/product-import";
import { storeImage } from "@/lib/storage";
import { randomToken } from "@/lib/security";

const sourceLink = z.object({
  sourceId: z.string().uuid().optional(),
  create: z
    .object({
      kind: z.enum(["site", "contact", "magasin"]),
      name: z.string().trim().min(1).max(80),
      url: z.string().trim().url().max(500).optional().or(z.literal("")),
      phone: z.string().trim().max(40).optional(),
    })
    .optional(),
  price: z.string().max(30).optional(),
  priceMax: z.string().max(30).optional(),
  currency: z.string().length(3).optional(),
  url: z.string().trim().url().max(1000).optional().or(z.literal("")),
  note: z.string().max(300).optional(),
});

const itemPayload = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Donne un titre à l'item.").max(160),
  description: z.string().max(2000).default(""),
  categoryId: z.string().uuid().nullable(),
  price: z.string().max(30).optional(),
  priceMax: z.string().max(30).optional(),
  currency: z.string().length(3).default("XOF"),
  priority: z.number().int().min(1).max(3).default(2),
  status: z.enum(["disponible", "reserve", "offert"]).default("disponible"),
  isSecret: z.boolean().default(false),
  privateNotes: z.string().max(4000).default(""),
  attributes: z.record(z.string().max(60), z.string().max(120)).default({}),
  /** Images gardées ou ajoutées par lien, dans l'ordre voulu. */
  images: z
    .array(z.object({ url: z.string().url().max(2000).or(z.string().regex(/^\/uploads\//)), origin: z.enum(["upload", "lien", "recherche", "import"]) }))
    .max(12)
    .default([]),
  sources: z.array(sourceLink).max(10).default([]),
});

export type SaveState = { error?: string; ok?: boolean } | undefined;

export async function saveItem(_: SaveState, form: FormData): Promise<SaveState> {
  await requireAdmin();
  let payload: z.infer<typeof itemPayload>;
  try {
    const parsed = itemPayload.safeParse(JSON.parse(String(form.get("payload") ?? "{}")));
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
    payload = parsed.data;
  } catch {
    return { error: "Formulaire illisible. Recharge la page." };
  }

  const db = await getDb();

  // Images envoyées depuis l'appareil.
  const uploaded: { url: string; origin: "upload" }[] = [];
  try {
    for (const f of form.getAll("files")) {
      if (f instanceof File && f.size > 0) uploaded.push({ url: await storeImage(f), origin: "upload" });
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Échec de l'envoi de l'image." };
  }

  const attributes: Record<string, string> = Object.fromEntries(
    Object.entries(payload.attributes)
      .map(([k, v]) => [k, v.trim()] as const)
      .filter(([, v]) => v.length > 0),
  );
  const values = {
    title: payload.title,
    description: payload.description.trim(),
    categoryId: payload.categoryId,
    ...parseRange(payload.price, payload.priceMax),
    currency: payload.currency.toUpperCase(),
    priority: payload.priority,
    status: payload.status,
    isSecret: payload.isSecret,
    privateNotes: payload.privateNotes,
    attributes,
    updatedAt: new Date(),
  };

  let itemId = payload.id;
  if (itemId) {
    const [row] = await db.update(schema.items).set(values).where(eq(schema.items.id, itemId)).returning({ id: schema.items.id });
    if (!row) return { error: "Cet item n'existe plus." };
  } else {
    let slug = slugify(payload.title) || "item";
    const [clash] = await db.select({ id: schema.items.id }).from(schema.items).where(eq(schema.items.slug, slug)).limit(1);
    if (clash) slug = `${slug}-${randomToken(3).toLowerCase()}`;
    const [{ min }] = await db.select({ min: sql<number>`coalesce(min(${schema.items.sortOrder}), 0)` }).from(schema.items);
    const [row] = await db.insert(schema.items).values({ ...values, slug, sortOrder: Number(min) - 1 }).returning({ id: schema.items.id });
    itemId = row.id;
  }

  // Images : on réécrit la liste dans l'ordre reçu.
  await db.delete(schema.itemImages).where(eq(schema.itemImages.itemId, itemId));
  const allImages = [...payload.images, ...uploaded];
  if (allImages.length) {
    await db.insert(schema.itemImages).values(
      allImages.map((img, position) => ({ itemId: itemId!, url: img.url, origin: img.origin, alt: payload.title, position })),
    );
  }

  // Sources : création des nouvelles, mise à jour de « dernière utilisation » pour les remonter en tête.
  await db.delete(schema.itemSources).where(eq(schema.itemSources.itemId, itemId));
  const seen = new Set<string>();
  for (const s of payload.sources) {
    let sourceId = s.sourceId;
    if (!sourceId && s.create) {
      const [created] = await db
        .insert(schema.sources)
        .values({ kind: s.create.kind, name: s.create.name, url: s.create.url || null, phone: s.create.phone || null })
        .returning({ id: schema.sources.id });
      sourceId = created.id;
    }
    if (!sourceId || seen.has(sourceId)) continue;
    seen.add(sourceId);
    await db.update(schema.sources).set({ lastUsedAt: new Date() }).where(eq(schema.sources.id, sourceId));
    await db.insert(schema.itemSources).values({
      itemId,
      sourceId,
      ...parseRange(s.price, s.priceMax),
      currency: s.currency ?? null,
      url: s.url || null,
      note: s.note ?? "",
    });
  }

  // Apprentissage : chaque valeur d'attribut est retenue pour pré-remplir les prochains items de la catégorie.
  if (payload.categoryId) {
    for (const [key, value] of Object.entries(attributes)) {
      await db
        .insert(schema.profileAttributes)
        .values({ categoryId: payload.categoryId, key, value })
        .onConflictDoUpdate({
          target: [schema.profileAttributes.categoryId, schema.profileAttributes.key, schema.profileAttributes.value],
          set: { uses: sql`${schema.profileAttributes.uses} + 1`, lastUsedAt: new Date() },
        });
    }
  }

  // Changement manuel de statut vers « disponible » : les réservations actives sont closes.
  if (payload.status === "disponible") {
    await db
      .update(schema.reservations)
      .set({ active: false })
      .where(and(eq(schema.reservations.itemId, itemId), eq(schema.reservations.active, true)));
  }

  updateTag(PUBLIC_TAG);
  revalidatePath("/");
  revalidatePath("/admin");
  redirect(`/admin?enregistre=${encodeURIComponent(payload.title)}`);
}

export async function deleteItem(form: FormData) {
  await requireAdmin();
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return;
  const db = await getDb();
  await db.delete(schema.items).where(eq(schema.items.id, id.data));
  updateTag(PUBLIC_TAG);
  revalidatePath("/");
  redirect("/admin?supprime=1");
}

export async function moveItem(form: FormData) {
  await requireAdmin();
  const id = z.string().uuid().safeParse(form.get("id"));
  const dir = form.get("dir") === "up" ? -1 : 1;
  if (!id.success) return;
  const db = await getDb();
  const all = await db.select({ id: schema.items.id }).from(schema.items).orderBy(schema.items.sortOrder, sql`${schema.items.createdAt} desc`);
  const idx = all.findIndex((r) => r.id === id.data);
  const swap = idx + dir;
  if (idx < 0 || swap < 0 || swap >= all.length) return;
  [all[idx], all[swap]] = [all[swap], all[idx]];
  for (let i = 0; i < all.length; i++) {
    await db.update(schema.items).set({ sortOrder: i }).where(eq(schema.items.id, all[i].id));
  }
  updateTag(PUBLIC_TAG);
  revalidatePath("/");
  revalidatePath("/admin");
}

export type ImportState = { ok: true; data: ImportedProduct } | { ok: false; error: string };

export async function importFromUrl(url: string): Promise<ImportState> {
  await requireAdmin();
  try {
    return { ok: true, data: await importProduct(url.trim()) };
  } catch (e) {
    const msg = e instanceof Error && e.name !== "TimeoutError" ? e.message : "Le site met trop de temps à répondre.";
    return { ok: false, error: msg };
  }
}

const sourceInput = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  kind: z.enum(["site", "contact", "magasin"]),
  name: z.string().trim().min(1, "Donne un nom à la source.").max(80),
  url: z.string().trim().url("Lien invalide.").max(500).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional(),
  privateNote: z.string().max(500).optional(),
});

export async function saveSource(_: SaveState, form: FormData): Promise<SaveState> {
  await requireAdmin();
  const parsed = sourceInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
  const { id, ...v } = parsed.data;
  const db = await getDb();
  const values = { kind: v.kind, name: v.name, url: v.url || null, phone: v.phone || null, privateNote: v.privateNote ?? "" };
  if (id) await db.update(schema.sources).set(values).where(eq(schema.sources.id, id));
  else await db.insert(schema.sources).values(values);
  // Le site web d'un magasin ou d'un site est affiché sur la liste publique.
  updateTag(PUBLIC_TAG);
  revalidatePath("/admin/sources");
  return { ok: true };
}

export async function deleteSource(form: FormData) {
  await requireAdmin();
  const id = z.string().uuid().safeParse(form.get("id"));
  if (!id.success) return;
  const db = await getDb();
  await db.delete(schema.sources).where(eq(schema.sources.id, id.data));
  revalidatePath("/admin/sources");
  updateTag(PUBLIC_TAG);
  revalidatePath("/");
}

const settingsInput = z.object({
  ownerName: z.string().trim().min(1).max(60),
  birthdayDay: z.coerce.number().int().min(1).max(31),
  birthdayMonth: z.coerce.number().int().min(1).max(12),
  notifyMode: z.enum(["anonyme", "detaille", "resume"]),
  notifyEmail: z.string().trim().email("Adresse e-mail invalide.").max(200).optional().or(z.literal("")),
  defaultCurrency: z.string().trim().length(3),
  momoMtn: z.string().trim().max(30).optional(),
  momoMoov: z.string().trim().max(30).optional(),
  momoName: z.string().trim().max(80).optional(),
  quote: z.string().trim().min(1).max(160),
});

export async function saveSettings(_: SaveState, form: FormData): Promise<SaveState> {
  await requireAdmin();
  const parsed = settingsInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire invalide." };
  const v = parsed.data;
  const db = await getDb();
  await db
    .insert(schema.settings)
    .values({ id: 1, ...v, notifyEmail: v.notifyEmail || null, defaultCurrency: v.defaultCurrency.toUpperCase(), momoMtn: v.momoMtn || null, momoMoov: v.momoMoov || null, momoName: v.momoName || null })
    .onConflictDoUpdate({
      target: schema.settings.id,
      set: { ...v, notifyEmail: v.notifyEmail || null, defaultCurrency: v.defaultCurrency.toUpperCase(), momoMtn: v.momoMtn || null, momoMoov: v.momoMoov || null, momoName: v.momoName || null, updatedAt: new Date() },
    });
  updateTag(PUBLIC_TAG);
  revalidatePath("/");
  revalidatePath("/admin/reglages");
  return { ok: true };
}

/** Oublie une valeur apprise (ex. ancienne pointure). */
export async function forgetAttribute(form: FormData) {
  await requireAdmin();
  const categoryId = z.string().uuid().safeParse(form.get("categoryId"));
  const key = String(form.get("key") ?? "");
  const value = String(form.get("value") ?? "");
  if (!categoryId.success) return;
  const db = await getDb();
  await db
    .delete(schema.profileAttributes)
    .where(
      and(
        eq(schema.profileAttributes.categoryId, categoryId.data),
        eq(schema.profileAttributes.key, key),
        eq(schema.profileAttributes.value, value),
      ),
    );
  revalidatePath("/admin/reglages");
}

