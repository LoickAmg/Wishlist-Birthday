import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { randomToken, sha256 } from "./security";

const COOKIE = "wl_admin";
const SESSION_DAYS = 7;
const PENDING_MINUTES = 10;

const cookieOptions = (expires: Date) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  expires,
});

/** Étape 1 réussie (mot de passe) : session en attente du code A2F. */
export async function startPendingSession(adminId: string) {
  const db = await getDb();
  const token = randomToken();
  const expiresAt = new Date(Date.now() + PENDING_MINUTES * 60_000);
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
  await db.insert(schema.sessions).values({ tokenHash: sha256(token), adminId, expiresAt });
  (await cookies()).set(COOKIE, token, cookieOptions(expiresAt));
}

/** Étape 2 réussie (A2F) : nouvelle session complète, l'ancienne est supprimée (pas de fixation). */
export async function promoteSession() {
  const db = await getDb();
  const jar = await cookies();
  const old = jar.get(COOKIE)?.value;
  if (!old) return false;
  const [row] = await db
    .delete(schema.sessions)
    .where(eq(schema.sessions.tokenHash, sha256(old)))
    .returning();
  if (!row || row.expiresAt < new Date()) return false;
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db
    .insert(schema.sessions)
    .values({ tokenHash: sha256(token), adminId: row.adminId, verified: true, expiresAt });
  jar.set(COOKIE, token, cookieOptions(expiresAt));
  return true;
}

async function readSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.sessions)
    .where(and(eq(schema.sessions.tokenHash, sha256(token)), gt(schema.sessions.expiresAt, sql`now()`)))
    .limit(1);
  return row ?? null;
}

export async function getPendingAdminId(): Promise<string | null> {
  const s = await readSession();
  return s && !s.verified ? s.adminId : null;
}

export async function isAdmin(): Promise<boolean> {
  const s = await readSession();
  return Boolean(s?.verified);
}

/** À appeler en tête de chaque page et de chaque action d'administration. */
export async function requireAdmin(): Promise<string> {
  const s = await readSession();
  if (!s?.verified) redirect("/admin/connexion");
  return s.adminId;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
  }
  jar.delete(COOKIE);
}
