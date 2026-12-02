import "server-only";
import * as schema from "./schema";
import { createDb, type Db } from "./client";

const globalForDb = globalThis as unknown as { __wishlistDb?: Promise<Db> };

/**
 * Base de données partagée.
 * - DATABASE_URL défini (Neon en production) : pilote postgres-js.
 * - Sinon : PGlite (Postgres embarqué) dans .data/pglite, pour essayer en local sans rien installer.
 */
export function getDb(): Promise<Db> {
  if (!globalForDb.__wishlistDb) globalForDb.__wishlistDb = createDb();
  return globalForDb.__wishlistDb;
}

export { schema };
