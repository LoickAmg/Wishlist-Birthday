"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { clientIpHash, randomToken, sha256, verifyTurnstile } from "@/lib/security";
import { rateLimit } from "@/lib/rate-limit";
import { getSettings, PUBLIC_TAG } from "@/lib/queries";
import { sendAdminMail } from "@/lib/notify";
import { STATUS_LABEL } from "@/lib/format";

export type ReserveResult =
  | { ok: true; token: string; status: "reserve" | "offert" }
  | { ok: false; error: string; taken?: boolean };

const reserveInput = z.object({
  itemId: z.string().uuid(),
  status: z.enum(["reserve", "offert"]),
  guestName: z.string().trim().max(40).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

export async function reserveItem(input: z.input<typeof reserveInput>): Promise<ReserveResult> {
  const parsed = reserveInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Demande invalide. Recharge la page et réessaie." };
  const { itemId, status, guestName, turnstileToken } = parsed.data;

  const ip = await clientIpHash();
  const limit = await rateLimit(`reserve:${ip}`, 8, 3600);
  if (!limit.ok) {
    return { ok: false, error: `Trop de réservations depuis cet appareil. Réessaie dans ${Math.ceil(limit.retryAfterSec / 60)} min.` };
  }
  if (!(await verifyTurnstile(turnstileToken))) {
    return { ok: false, error: "La vérification anti-robot a échoué. Coche la case puis réessaie." };
  }

  const db = await getDb();
  // Mise à jour conditionnelle : si deux personnes cliquent en même temps, une seule gagne.
  const [item] = await db
    .update(schema.items)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(schema.items.id, itemId), eq(schema.items.status, "disponible"), eq(schema.items.isSecret, false)))
    .returning({ id: schema.items.id, title: schema.items.title });

  if (!item) {
    updateTag(PUBLIC_TAG);
  revalidatePath("/");
    return { ok: false, taken: true, error: "Quelqu'un vient de le prendre juste avant toi. La liste a été actualisée." };
  }

  const token = randomToken(24);
  const name = guestName && guestName.length > 0 ? guestName : null;
  await db.insert(schema.reservations).values({
    itemId,
    status,
    guestName: name,
    cancelTokenHash: sha256(token),
    ipHash: ip,
  });

  const settings = await getSettings();
  if (settings.notifyMode !== "resume") {
    const detailed = settings.notifyMode === "detaille";
    const sent = await sendAdminMail(settings.notifyEmail, {
      subject: detailed
        ? `${STATUS_LABEL[status]} : ${item.title}`
        : "Ta wishlist a bougé",
      text: detailed
        ? `${name ?? "Quelqu'un"} a marqué « ${item.title} » comme ${STATUS_LABEL[status].toLowerCase()}.`
        : "Un item de ta wishlist vient d'être réservé ou offert. Les détails restent cachés pour garder la surprise.",
    });
    if (sent) {
      await db
        .update(schema.reservations)
        .set({ notifiedAt: new Date() })
        .where(eq(schema.reservations.cancelTokenHash, sha256(token)));
    }
  }

  updateTag(PUBLIC_TAG);
  revalidatePath("/");
  return { ok: true, token, status };
}

const cancelInput = z.object({ itemId: z.string().uuid(), token: z.string().min(10).max(200) });

export async function cancelReservation(input: z.input<typeof cancelInput>): Promise<{ ok: boolean; error?: string }> {
  const parsed = cancelInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Lien d'annulation invalide." };
  const ip = await clientIpHash();
  const limit = await rateLimit(`cancel:${ip}`, 20, 3600);
  if (!limit.ok) return { ok: false, error: "Trop de tentatives. Réessaie plus tard." };

  const db = await getDb();
  const [resa] = await db
    .update(schema.reservations)
    .set({ active: false })
    .where(
      and(
        eq(schema.reservations.itemId, parsed.data.itemId),
        eq(schema.reservations.cancelTokenHash, sha256(parsed.data.token)),
        eq(schema.reservations.active, true),
      ),
    )
    .returning();
  if (!resa) return { ok: false, error: "Cette réservation n'existe plus ou a déjà été annulée." };

  await db
    .update(schema.items)
    .set({ status: "disponible", updatedAt: new Date() })
    .where(eq(schema.items.id, parsed.data.itemId));
  updateTag(PUBLIC_TAG);
  revalidatePath("/");
  return { ok: true };
}
