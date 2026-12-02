/**
 * Applique les migrations SQL (dossier drizzle/) puis insère les catégories de départ et les réglages.
 * Local (PGlite) : `npm run db:migrate`. Neon : définir DATABASE_URL avant.
 */
import { loadEnvConfig } from "@next/env";
// Mode développement explicite : sans ce « true », Next lit .env.production.local et viserait la base en ligne.
// Pour Neon, définir DATABASE_URL dans la fenêtre PowerShell avant la commande.
loadEnvConfig(process.cwd(), true);

import { sql } from "drizzle-orm";
import { createDb } from "../src/db/client";
import * as schema from "../src/db/schema";
import { DEFAULT_CATEGORIES } from "../src/db/seed-data";

async function main() {
  const db = await createDb();
  if (process.env.DATABASE_URL) {
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    await migrate(db as never, { migrationsFolder: "drizzle" });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db as never, { migrationsFolder: "drizzle" });
  }
  console.log("Migrations appliquées.");

  await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing();
  for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
    await db
      .insert(schema.categories)
      .values({ ...c, sortOrder: i })
      .onConflictDoUpdate({ target: schema.categories.slug, set: { attributeSchema: c.attributeSchema, sortOrder: i } });
  }
  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(schema.categories);
  console.log(`Catégories en base : ${n}.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
