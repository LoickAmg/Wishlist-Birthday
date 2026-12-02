import "server-only";

type Mail = { subject: string; text: string };

/**
 * Envoi d'un e-mail à l'admin via l'API Resend (sans SDK).
 * Sans RESEND_API_KEY, le message est seulement écrit dans les logs du serveur.
 */
export async function sendAdminMail(to: string | null | undefined, mail: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const dest = to ?? process.env.ADMIN_NOTIFY_EMAIL;
  if (!key || !dest) {
    console.info(`[notification non envoyée : Resend non configuré] ${mail.subject}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.MAIL_FROM ?? "Wishlist <onboarding@resend.dev>",
        to: [dest],
        subject: mail.subject,
        text: mail.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error(`[notification] Resend a répondu ${res.status}`);
    return res.ok;
  } catch (e) {
    console.error("[notification] échec de l'envoi", e);
    return false;
  }
}
