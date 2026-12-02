import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

type Result = { ok: true } | { ok: false; retryAfterSec: number };

/**
 * Fenêtre fixe stockée en base : `limit` actions par `windowSec` pour une clé.
 * Atomique grâce à INSERT … ON CONFLICT.
 */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<Result> {
  const db = await getDb();
  const rows = await db.execute<{ count: number; window_start: string }>(sql`
    insert into rate_limits (key, window_start, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSec})
                   then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSec})
                   then now() else rate_limits.window_start end
    returning count, window_start
  `);
  const row = rowsOf<{ count: number; window_start: string }>(rows)[0];
  if (!row || row.count <= limit) return { ok: true };
  const elapsed = (Date.now() - new Date(row.window_start).getTime()) / 1000;
  return { ok: false, retryAfterSec: Math.max(1, Math.ceil(windowSec - elapsed)) };
}

/** Verrouillage progressif après échecs (connexion, codes d'accès). */
export async function checkLock(key: string): Promise<Result> {
  const db = await getDb();
  const rows = await db.execute<{ locked_until: string | null }>(
    sql`select locked_until from rate_limits where key = ${"lock:" + key}`,
  );
  const until = rowsOf<{ locked_until: string | null }>(rows)[0]?.locked_until;
  if (until && new Date(until).getTime() > Date.now()) {
    return { ok: false, retryAfterSec: Math.ceil((new Date(until).getTime() - Date.now()) / 1000) };
  }
  return { ok: true };
}

/** Enregistre un échec ; à partir du 5e, attente de 30 s doublée à chaque nouvel échec (max 1 h). */
export async function registerFailure(key: string): Promise<void> {
  const db = await getDb();
  await db.execute(sql`
    insert into rate_limits (key, window_start, count, failures)
    values (${"lock:" + key}, now(), 0, 1)
    on conflict (key) do update set
      failures = rate_limits.failures + 1,
      locked_until = case when rate_limits.failures + 1 >= 5
        then now() + make_interval(secs => least(3600, 30 * power(2, rate_limits.failures + 1 - 5)))
        else rate_limits.locked_until end
  `);
}

export async function clearFailures(key: string): Promise<void> {
  const db = await getDb();
  await db.execute(sql`delete from rate_limits where key = ${"lock:" + key}`);
}

/** postgres-js renvoie un tableau, PGlite un objet { rows }. */
export function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  return ((result as { rows?: T[] }).rows ?? []) as T[];
}
