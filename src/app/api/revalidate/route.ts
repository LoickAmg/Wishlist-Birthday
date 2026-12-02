import { revalidatePath, revalidateTag } from "next/cache";
import { PUBLIC_TAG } from "@/lib/queries";
import { safeEqual } from "@/lib/security";

/** Appelé par `npm run items:import -- … --prod` : la liste publique relit la base à la prochaine visite. */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return new Response("Non autorisé", { status: 401 });
  }
  revalidateTag(PUBLIC_TAG, { expire: 0 });
  revalidatePath("/");
  return Response.json({ ok: true });
}
