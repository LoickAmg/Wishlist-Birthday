"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { hash, verify } from "@node-rs/argon2";
import * as OTPAuth from "otpauth";
import { getDb, schema } from "@/db";
import { destroySession, getPendingAdminId, promoteSession, startPendingSession } from "@/lib/auth";
import { checkLock, clearFailures, rateLimit, registerFailure } from "@/lib/rate-limit";
import { clientIpHash } from "@/lib/security";

export type FormState = { error?: string } | undefined;

const GENERIC = "Identifiants incorrects.";
// Hachage factice : la vérification prend le même temps, que l'e-mail existe ou non.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hash("wishlist-dummy-password"));

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const ip = await clientIpHash();

  const burst = await rateLimit(`login:${ip}`, 10, 900);
  if (!burst.ok) return { error: `Trop de tentatives. Réessaie dans ${Math.ceil(burst.retryAfterSec / 60)} min.` };
  for (const key of [`login-ip:${ip}`, `login-mail:${email}`]) {
    const lock = await checkLock(key);
    if (!lock.ok) return { error: `Accès bloqué temporairement. Réessaie dans ${lock.retryAfterSec} s.` };
  }

  const db = await getDb();
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.email, email)).limit(1);
  const valid = await verify(admin?.passwordHash ?? (await getDummyHash()), password).catch(() => false);
  if (!admin || !valid) {
    await registerFailure(`login-ip:${ip}`);
    await registerFailure(`login-mail:${email}`);
    return { error: GENERIC };
  }
  await startPendingSession(admin.id);
  redirect("/admin/a2f");
}

export async function verifyTotp(_: FormState, form: FormData): Promise<FormState> {
  const code = String(form.get("code") ?? "").replace(/\s/g, "");
  const adminId = await getPendingAdminId();
  if (!adminId) redirect("/admin/connexion");

  const lock = await checkLock(`totp:${adminId}`);
  if (!lock.ok) return { error: `Trop d'essais. Réessaie dans ${lock.retryAfterSec} s.` };

  const db = await getDb();
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.id, adminId)).limit(1);
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(admin.totpSecret), digits: 6, period: 30 });
  if (!/^\d{6}$/.test(code) || totp.validate({ token: code, window: 1 }) === null) {
    await registerFailure(`totp:${adminId}`);
    return { error: "Code incorrect ou expiré. Prends le code affiché maintenant dans ton application." };
  }
  await clearFailures(`totp:${adminId}`);
  const ip = await clientIpHash();
  await clearFailures(`login-ip:${ip}`);
  await clearFailures(`login-mail:${admin.email}`);
  if (!(await promoteSession())) redirect("/admin/connexion");
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/connexion");
}
