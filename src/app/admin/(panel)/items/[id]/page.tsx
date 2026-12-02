import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getAdminItem, getCategories, getProfileAttributes, getSettings, getSources } from "@/lib/queries";
import { ItemEditor, type EditorItem } from "@/components/admin/item-editor";
import { STATUS_LABEL } from "@/lib/format";

// Page derrière une session : elle attend la vérification serveur, la navigation ne peut pas être instantanée.
export const instant = false;

const toPriceInput = (cents: number | null) => (cents == null ? "" : String(cents / 100).replace(".", ","));

export default async function EditItemPage({ params }: PageProps<"/admin/items/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [data, categories, sources, profile, settings] = await Promise.all([
    getAdminItem(id),
    getCategories(),
    getSources(),
    getProfileAttributes(),
    getSettings(),
  ]);
  if (!data) notFound();
  const { item, images, links, reservations } = data;

  const editorItem: EditorItem = {
    id: item.id,
    title: item.title,
    description: item.description,
    categoryId: item.categoryId,
    price: toPriceInput(item.priceCents),
    priceMax: toPriceInput(item.priceMaxCents),
    currency: item.currency,
    priority: item.priority,
    status: item.status,
    isSecret: item.isSecret,
    privateNotes: item.privateNotes,
    attributes: item.attributes,
    images: images.map((i) => ({ url: i.url, origin: i.origin })),
    sources: links.map((l, i) => ({
      key: `s${i}`,
      sourceId: l.sourceId,
      price: toPriceInput(l.priceCents),
      priceMax: toPriceInput(l.priceMaxCents),
      currency: l.currency ?? item.currency,
      url: l.url ?? "",
      note: l.note,
    })),
  };

  const active = reservations.filter((r) => r.active);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin" className="text-sm text-givre/70 hover:text-os">
        ← Tous les items
      </Link>
      <h1 className="-skew-x-6 font-display text-5xl font-black uppercase leading-none tracking-tight">Modifier</h1>
      {active.length > 0 && (
        <details className="cut cut-sm bg-nuit px-4 py-3 text-sm text-givre/85">
          <summary className="cursor-pointer select-none font-semibold">
            {STATUS_LABEL[active[0].status]} · voir qui (attention, ça peut gâcher la surprise)
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {active.map((r) => (
              <li key={r.id}>
                {r.guestName ?? "Anonyme"} · {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: settings.timezone }).format(r.createdAt)}
              </li>
            ))}
          </ul>
        </details>
      )}
      <ItemEditor item={editorItem} categories={categories} sources={sources} profile={profile} defaultCurrency={settings.defaultCurrency} />
    </div>
  );
}
