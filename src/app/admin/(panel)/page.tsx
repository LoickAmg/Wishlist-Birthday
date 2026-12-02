import Link from "next/link";
import { getAdminItems, getCategories } from "@/lib/queries";
import { requireAdmin } from "@/lib/auth";
import { formatRange, STATUS_LABEL } from "@/lib/format";
import { deleteItem, moveItem } from "../actions";
import { Icon } from "@/components/icons";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { primaryBtn } from "@/components/admin/ui";

// Page derrière une session : elle attend la vérification serveur, la navigation ne peut pas être instantanée.
export const instant = false;

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const [items, categories, sp] = await Promise.all([getAdminItems(), getCategories(), searchParams]);
  const saved = typeof sp.enregistre === "string" ? sp.enregistre : null;
  const counts = {
    disponible: items.filter((i) => i.status === "disponible").length,
    reserve: items.filter((i) => i.status === "reserve").length,
    offert: items.filter((i) => i.status === "offert").length,
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="-skew-x-6 font-display text-5xl font-black uppercase leading-none tracking-tight">Items</h1>
          <p className="mt-2 text-sm text-givre/70">
            {counts.disponible} disponible{counts.disponible > 1 ? "s" : ""} · {counts.reserve} réservé{counts.reserve > 1 ? "s" : ""} · {counts.offert} offert
            {counts.offert > 1 ? "s" : ""}
          </p>
        </div>
        <Link href="/admin/items/nouveau" className={primaryBtn}>
          <Icon name="plus" size={20} /> Nouvel item
        </Link>
      </div>

      {saved && (
        <p role="status" className="cut cut-sm bg-cobalt/20 px-4 py-3 text-sm text-givre">
          « {saved} » est enregistré et visible sur le site.
        </p>
      )}
      {sp.supprime && <p role="status" className="cut cut-sm bg-nuit px-4 py-3 text-sm text-givre">Item supprimé.</p>}

      {items.length === 0 ? (
        <div className="cut bg-nuit px-6 py-14 text-center">
          <p className="font-display text-3xl font-extrabold uppercase">Aucun item pour l&apos;instant</p>
          <p className="mt-2 text-givre/70">Commence par coller le lien d&apos;un produit : le formulaire se remplit tout seul.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item, idx) => (
            <li key={item.id} className="cut flex items-center gap-3 bg-nuit p-3 sm:gap-4">
              <div className="size-16 shrink-0 overflow-hidden bg-nuit-2">
                {item.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.cover} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="grid h-full place-items-center text-azur/40">
                    <Icon name="gift" size={26} />
                  </div>
                )}
              </div>
              <Link href={`/admin/items/${item.id}`} className="min-w-0 flex-1">
                <p className="truncate font-display text-xl font-extrabold uppercase tracking-wide">{item.title}</p>
                <p className="truncate text-sm text-givre/65">
                  {categories.find((c) => c.id === item.categoryId)?.name ?? "Sans catégorie"}
                  {" · "}
                  {formatRange(item.priceCents, item.priceMaxCents, item.currency) ?? "prix libre"}
                  {item.isSecret && " · secret"}
                </p>
              </Link>
              <span
                className={`hidden -skew-x-12 px-2.5 py-1 text-xs font-bold uppercase tracking-wider sm:inline ${
                  item.status === "disponible" ? "bg-nuit-2 text-givre" : "bg-os text-abysse"
                }`}
              >
                {STATUS_LABEL[item.status]}
              </span>
              <div className="flex items-center">
                <form action={moveItem}>
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="dir" value="up" />
                  <button disabled={idx === 0} className="grid size-9 place-items-center text-givre/70 hover:text-os disabled:opacity-25" aria-label="Monter">
                    <Icon name="chevron-up" size={18} />
                  </button>
                </form>
                <form action={moveItem}>
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="dir" value="down" />
                  <button disabled={idx === items.length - 1} className="grid size-9 place-items-center text-givre/70 hover:text-os disabled:opacity-25" aria-label="Descendre">
                    <Icon name="chevron-down" size={18} />
                  </button>
                </form>
                <form action={deleteItem}>
                  <input type="hidden" name="id" value={item.id} />
                  <ConfirmButton message={`Supprimer « ${item.title} » ? Cette action est définitive.`} label="Supprimer" />
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
