import "server-only";
import { io } from "next/cache";
import * as schema from "./schema";
import { createDb, type Db } from "./client";

const globalForDb = globalThis as unknown as { __wishlistDb?: Promise<Db> };

/**
 * Base de données partagée.
 * - DATABASE_URL défini (Neon en production) : pilote postgres-js.
 * - Sinon : PGlite (Postgres embarqué) dans .data/pglite, pour essayer en local sans rien installer.
 */
export async function getDb(): Promise<Db> {
  // Signale une entrée-sortie à Next.js : hors cache, la lecture se fait à la requête, jamais au prérendu.
  await io();
  if (!globalForDb.__wishlistDb) globalForDb.__wishlistDb = createDb();
  return globalForDb.__wishlistDb;
}

export { schema };
