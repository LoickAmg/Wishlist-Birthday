"use client";

import { useMemo, useState } from "react";
import type { PublicItem } from "@/lib/queries";
import { displayPrice, STATUS_LABEL } from "@/lib/format";
import { ItemDialog } from "./item-dialog";
import { Icon } from "@/components/icons";

type Cat = { id: string; name: string; slug: string };

export function ItemBrowser({ items, categories, turnstileSiteKey }: { items: PublicItem[]; categories: Cat[]; turnstileSiteKey?: string }) {
  const [active, setActive] = useState<string>("tout");
  const [openId, setOpenId] = useState<string | null>(null);

  const used = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items) if (i.categoryId) counts.set(i.categoryId, (counts.get(i.categoryId) ?? 0) + 1);
    return categories.filter((c) => counts.has(c.id)).map((c) => ({ ...c, count: counts.get(c.id)! }));
  }, [items, categories]);

  const visible = active === "tout" ? items : items.filter((i) => i.categoryId === active);
  const open = items.find((i) => i.id === openId) ?? null;
  const catName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? "Divers";

  if (items.length === 0) {
    return (
      <div className="cut mx-auto max-w-xl bg-nuit px-8 py-14 text-center" data-reveal>
        <p className="font-display text-4xl font-extrabold uppercase tracking-wide">La liste se prépare</p>
        <p className="mt-3 text-givre/80">Les premières idées arrivent bientôt. Le compte à rebours, lui, ne s&apos;arrête pas.</p>
      </div>
    );
  }

  const menu = [{ id: "tout", name: "Tout voir", count: items.length }, ...used];

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14">
      {/* Menu des catégories, façon menu de jeu : épinglé sur ordinateur, défilant sur mobile. */}
      <nav aria-label="Catégories" className="lg:sticky lg:top-10 lg:self-start">
        <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0">
          {menu.map((c, idx) => {
            const on = active === c.id;
            return (
              <li key={c.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setActive(c.id)}
                  aria-pressed={on}
                  className={`group relative flex w-full items-baseline gap-3 overflow-hidden px-4 py-2.5 text-left transition-colors duration-200 lg:py-3 ${
                    on ? "text-os" : "text-givre/60 hover:text-os"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`absolute inset-0 -skew-x-12 bg-cobalt transition-transform duration-300 ease-out-expo ${
                      on ? "translate-x-0" : "-translate-x-[105%]"
                    }`}
                  />
                  <span className="relative tabular font-display text-sm font-bold text-azur group-aria-pressed:text-givre">{String(idx).padStart(2, "0")}</span>
                  <span className="relative whitespace-nowrap font-display text-xl font-extrabold uppercase tracking-wide lg:text-2xl">{c.name}</span>
                  <span className="relative ml-auto tabular text-xs text-givre/60 group-aria-pressed:text-givre">{c.count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((item, idx) => {
          const cover = item.images[0];
          const price = displayPrice(item);
          // Où le trouver, du moins cher au plus cher : deux noms au plus sur la carte, le reste dans la fiche.
          const names = [...item.sources]
            .sort((a, b) => (a.priceCents ?? Infinity) - (b.priceCents ?? Infinity))
            .map((s) => s.name);
          const where = names.length ? names.slice(0, 2).join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "") : null;
          const taken = item.status !== "disponible";
          return (
            <li key={item.id} data-reveal>
              <button
                type="button"
                onClick={() => setOpenId(item.id)}
                className="cut group relative flex h-full w-full flex-col bg-nuit text-left transition-transform duration-200 ease-out active:scale-[0.98]"
                aria-haspopup="dialog"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-nuit-2">
                  {cover ? (
                    // Images externes de sites marchands : balise img simple, sans passer par l'optimiseur.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cover.url}
                      alt={cover.alt || item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover transition-[transform,filter] duration-500 ease-out-expo group-hover:scale-[1.04] ${taken ? "grayscale-[0.7] brightness-50" : ""}`}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-azur/40">
                      <Icon name="gift" size={56} />
                    </div>
                  )}
                  <span className="absolute left-0 top-0 bg-abysse/80 px-3 py-1 font-display text-sm font-bold tabular text-azur backdrop-blur">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  {taken && (
                    <span className="absolute right-3 top-3 -skew-x-12 bg-os px-3 py-1 font-display text-sm font-extrabold uppercase tracking-wider text-abysse">
                      {STATUS_LABEL[item.status]}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-azur">{catName(item.categoryId)}</p>
                  <h3 className="font-display text-2xl font-extrabold uppercase leading-[1.02] tracking-wide text-os">{item.title}</h3>
                  {item.priority === 3 && <p className="font-serif text-lg italic text-givre">Celui-là me ferait vraiment plaisir.</p>}
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <span className="flex min-w-0 flex-col">
                      <span className="tabular text-givre/80">{price ?? "Prix libre"}</span>
                      {where && <span className="truncate text-xs text-givre/55">chez {where}</span>}
                    </span>
                    <span className="flex items-center gap-1 text-sm font-semibold text-azur transition-transform duration-200 group-hover:translate-x-1">
                      Voir <Icon name="arrow-right" size={18} />
                    </span>
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <ItemDialog item={open} categoryName={open ? catName(open.categoryId) : ""} onClose={() => setOpenId(null)} turnstileSiteKey={turnstileSiteKey} />
    </div>
  );
}
