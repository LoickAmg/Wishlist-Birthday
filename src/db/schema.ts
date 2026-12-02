import {
  pgTable,
  pgEnum,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const itemStatus = pgEnum("item_status", ["disponible", "reserve", "offert"]);
export const sourceKind = pgEnum("source_kind", ["site", "contact", "magasin"]);
export const imageOrigin = pgEnum("image_origin", ["upload", "lien", "recherche", "import"]);
export const notifyMode = pgEnum("notify_mode", ["anonyme", "detaille", "resume"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/** Réglages du site : une seule ligne (id = 1). */
export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  ownerName: text("owner_name").notNull().default("Mahouna"),
  birthdayMonth: integer("birthday_month").notNull().default(1),
  birthdayDay: integer("birthday_day").notNull().default(7),
  timezone: text("timezone").notNull().default("Africa/Porto-Novo"),
  notifyMode: notifyMode("notify_mode").notNull().default("anonyme"),
  notifyEmail: text("notify_email"),
  accessCodesEnabled: boolean("access_codes_enabled").notNull().default(false),
  defaultCurrency: text("default_currency").notNull().default("XOF"),
  momoMtn: text("momo_mtn"),
  momoMoov: text("momo_moov"),
  momoName: text("momo_name"),
  quote: text("quote").notNull().default("Le temps passe. Les gestes restent."),
  updatedAt: updatedAt(),
});

/** Catégories, avec le schéma des attributs propres à chacune (pointure, taille…). */
export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  /** [{ key: "pointure", label: "Pointure", type: "text" | "select", options?: string[] }] */
  attributeSchema: jsonb("attribute_schema").$type<AttributeField[]>().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
});

export type AttributeField = {
  key: string;
  label: string;
  type: "text" | "select";
  options?: string[];
  placeholder?: string;
};

/** Mémoire de l'automatisation : dernière valeur connue d'un attribut par catégorie. */
export const profileAttributes = pgTable(
  "profile_attributes",
  {
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: text("value").notNull(),
    uses: integer("uses").notNull().default(1),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.categoryId, t.key, t.value] })],
);

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    priceCents: integer("price_cents"),
    /** Haut de la fourchette (« de 8 000 à 9 000 ») ; vide pour un prix unique. */
    priceMaxCents: integer("price_max_cents"),
    currency: text("currency").notNull().default("XOF"),
    status: itemStatus("status").notNull().default("disponible"),
    isSecret: boolean("is_secret").notNull().default(false),
    priority: integer("priority").notNull().default(2),
    attributes: jsonb("attributes").$type<Record<string, string>>().notNull().default({}),
    privateNotes: text("private_notes").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("items_category_idx").on(t.categoryId)],
);

export const itemImages = pgTable(
  "item_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    origin: imageOrigin("origin").notNull(),
    alt: text("alt").notNull().default(""),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("item_images_item_idx").on(t.itemId)],
);

/** Sources réutilisables : sites, contacts, magasins. */
export const sources = pgTable("sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: sourceKind("kind").notNull(),
  name: text("name").notNull(),
  url: text("url"),
  phone: text("phone"),
  privateNote: text("private_note").notNull().default(""),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
});

export const itemSources = pgTable(
  "item_sources",
  {
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    priceCents: integer("price_cents"),
    priceMaxCents: integer("price_max_cents"),
    currency: text("currency"),
    url: text("url"),
    note: text("note").notNull().default(""),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.sourceId] })],
);

export const accessCodes = pgTable("access_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull(),
  codeHash: text("code_hash").notNull().unique(),
  enabled: boolean("enabled").notNull().default(true),
  canSeeSecret: boolean("can_see_secret").notNull().default(true),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const reservations = pgTable(
  "reservations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    status: itemStatus("status").notNull(),
    guestName: text("guest_name"),
    cancelTokenHash: text("cancel_token_hash").notNull(),
    ipHash: text("ip_hash"),
    active: boolean("active").notNull().default(true),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("reservations_item_idx").on(t.itemId)],
);

/** Administrateur unique. */
export const admins = pgTable("admins", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  totpSecret: text("totp_secret").notNull(),
  createdAt: createdAt(),
});

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  adminId: uuid("admin_id")
    .notNull()
    .references(() => admins.id, { onDelete: "cascade" }),
  /** false tant que le code A2F n'a pas été validé. */
  verified: boolean("verified").notNull().default(false),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

/** Limitation de débit stockée en base (pas de service tiers). */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
    failures: integer("failures").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
  },
  (t) => [uniqueIndex("rate_limits_key_idx").on(t.key)],
);

export type Item = typeof items.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Source = typeof sources.$inferSelect;
export type Settings = typeof settings.$inferSelect;
