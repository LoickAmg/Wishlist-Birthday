import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { safeEqual } from "@/lib/security";
import { sendAdminMail } from "@/lib/notify";

/**
 * Tâche quotidienne (Vercel Cron, voir vercel.json) :
 * 1. mode « résumé » : un e-mail sans détail s'il y a eu des réservations ;
 * 2. confidentialité : empreintes IP effacées après 30 jours, réservations supprimées à partir du 1er février.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return new Response("Non autorisé", { status: 401 });
  }

  const db = await getDb();
  const [settings] = await db.select().from(schema.settings).where(eq(schema.settings.id, 1)).limit(1);

  let digest = 0;
  if (settings?.notifyMode === "resume") {
    const pending = await db
      .select({ id: schema.reservations.id })
      .from(schema.reservations)
      .where(and(isNull(schema.reservations.notifiedAt), eq(schema.reservations.active, true)));
    digest = pending.length;
    if (digest > 0) {
      const sent = await sendAdminMail(settings.notifyEmail, {
        subject: "Ta wishlist a bougé",
        text: `${digest} item${digest > 1 ? "s ont" : " a"} été réservé${digest > 1 ? "s" : ""} ou offert${digest > 1 ? "s" : ""} depuis le dernier résumé. Les détails restent cachés.`,
      });
      if (sent) await db.update(schema.reservations).set({ notifiedAt: new Date() }).where(isNull(schema.reservations.notifiedAt));
    }
  }

  await db
    .update(schema.reservations)
    .set({ ipHash: null })
    .where(lt(schema.reservations.createdAt, sql`now() - interval '30 days'`));

  const now = new Date();
  const feb1 = new Date(Date.UTC(now.getUTCFullYear(), 1, 1));
  let purged = 0;
  if (now >= feb1) {
    const rows = await db.delete(schema.reservations).where(lt(schema.reservations.createdAt, feb1)).returning({ id: schema.reservations.id });
    purged = rows.length;
  }
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.windowStart, sql`now() - interval '2 days'`));

  return Response.json({ digest, purged });
}
