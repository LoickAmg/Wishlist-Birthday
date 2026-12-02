import Link from "next/link";
import { getCategories, getPublicItems, getSettings } from "@/lib/queries";
import { Countdown, LiveHourglass } from "@/components/countdown";
import { Skull } from "@/components/art";
import { Motion } from "@/components/motion";
import { ItemBrowser } from "@/components/wishlist/item-browser";
import { CopyButton } from "@/components/wishlist/copy-button";
import { Icon } from "@/components/icons";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export default async function Home() {
  const [settings, items, categories] = await Promise.all([getSettings(), getPublicItems(), getCategories()]);
  const dateLabel = `${settings.birthdayDay} ${MONTHS[settings.birthdayMonth - 1]}`;
  const dateCode = `${String(settings.birthdayDay).padStart(2, "0")}.${String(settings.birthdayMonth).padStart(2, "0")}`;
  const available = items.filter((i) => i.status === "disponible").length;
  const momo = [
    { label: "MTN MoMo", value: settings.momoMtn },
    { label: "Moov Money", value: settings.momoMoov },
  ].filter((m): m is { label: string; value: string } => Boolean(m.value));

  return (
    <>
      <Motion />

      {/* 1. Accueil épinglé : le compte à rebours reste en place pendant que la liste glisse par-dessus. */}
      <section data-hero className="sticky top-0 isolate h-dvh min-h-[640px] overflow-hidden">
        <div data-hero-inner className="relative h-full origin-top">
          {/* Bande diagonale Cobalt */}
          <div aria-hidden className="absolute -right-[20%] top-[18%] h-[38%] w-[95%] -rotate-[14deg] bg-cobalt/90" data-parallax="-0.15" />
          <div aria-hidden className="absolute -right-[20%] top-[18%] h-[38%] w-[95%] -rotate-[14deg] translate-y-[calc(100%+10px)] bg-nuit" />
          <Skull className="pointer-events-none absolute -left-16 bottom-[-6%] w-[min(70vw,520px)] text-os opacity-[0.04]" />

          <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 pt-6 sm:px-10 sm:pt-8">
            <p className="font-display text-sm font-bold uppercase tracking-[0.35em] text-givre">
              Memento <span className="text-azur">·</span> {dateCode}
            </p>
            <nav className="hidden gap-5 text-sm font-semibold text-givre/80 sm:flex">
              <a href="#liste" className="transition-colors hover:text-os">La liste</a>
              <a href="#autrement" className="transition-colors hover:text-os">Offrir autrement</a>
            </nav>
          </header>

          <div className="relative z-10 mx-auto grid h-[calc(100%-5rem)] max-w-7xl content-center items-center gap-6 px-5 sm:px-10 md:grid-cols-[1fr_auto]">
            <div className="flex flex-col gap-6">
              <p className="font-display text-[clamp(1rem,2.4vw,1.5rem)] font-bold uppercase tracking-[0.3em] text-givre">
                L&apos;anniversaire de {settings.ownerName}, le {dateLabel}
              </p>
              <Countdown month={settings.birthdayMonth} day={settings.birthdayDay} />
              <p className="max-w-md font-serif text-[clamp(1.4rem,3vw,2rem)] italic leading-snug text-givre">« {settings.quote} »</p>
            </div>
            <LiveHourglass
              month={settings.birthdayMonth}
              day={settings.birthdayDay}
              className="order-first h-24 justify-self-start text-givre md:order-none md:h-[min(62vh,520px)] md:justify-self-auto"
            />
          </div>

          <a
            href="#liste"
            className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-1 text-xs font-semibold uppercase tracking-[0.3em] text-givre/70 transition-colors hover:text-os"
          >
            Voir la liste
            <Icon name="chevron-down" size={20} />
          </a>
        </div>
      </section>

      <main className="relative z-10 bg-abysse shadow-[0_-40px_80px_rgba(0,0,0,0.6)]">
        {/* Bord supérieur coupé, comme une page de menu qui entre. */}
        <div aria-hidden className="h-10 -translate-y-full bg-abysse [clip-path:polygon(0_100%,100%_0,100%_100%)]" />

        {/* 2. La liste */}
        <section id="liste" className="mx-auto max-w-7xl scroll-mt-6 px-5 pb-28 sm:px-10">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-6" data-reveal>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-azur">Ce qui me ferait plaisir</p>
              <h2 className="mt-2 -skew-x-6 font-display text-[clamp(3.2rem,9vw,7rem)] font-black uppercase leading-[0.85] tracking-tight">
                La liste
              </h2>
            </div>
            {items.length > 0 && (
              <p className="max-w-xs text-givre/80">
                <span className="tabular font-display text-3xl font-bold text-os">{available}</span> idée{available > 1 ? "s" : ""} encore libre
                {available > 1 ? "s" : ""} sur {items.length}. Réserve celle que tu offres pour éviter les doublons.
              </p>
            )}
          </div>
          <ItemBrowser
            items={items}
            categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          />
        </section>

        {/* 3. Offrir autrement */}
        <section id="autrement" className="relative overflow-hidden border-t border-ligne bg-nuit/40 scroll-mt-6">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-24 sm:px-10 md:grid-cols-[1fr_1.1fr]">
            <div data-reveal>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-azur">Offrir autrement</p>
              <h2 className="mt-2 -skew-x-6 font-display text-[clamp(2.8rem,7vw,5.5rem)] font-black uppercase leading-[0.88] tracking-tight">
                Le geste compte plus que l&apos;objet
              </h2>
              <p className="mt-5 max-w-md text-givre/85">
                Tu préfères ne pas choisir ? Tu peux m&apos;envoyer une participation par Mobile Money, et je m&apos;offrirai moi-même l&apos;un des
                cadeaux de la liste.
              </p>
            </div>
            <div className="flex flex-col gap-4 self-center" data-reveal>
              {momo.length > 0 ? (
                momo.map((m) => (
                  <div key={m.label} className="cut flex flex-wrap items-center justify-between gap-4 bg-nuit p-5 sm:p-6">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-givre/60">{m.label}</p>
                      <p className="tabular mt-1 select-all font-display text-3xl font-bold tracking-wide sm:text-4xl">{m.value}</p>
                      {settings.momoName && <p className="mt-1 text-sm text-givre/70">Au nom de {settings.momoName}</p>}
                    </div>
                    <CopyButton value={m.value} label={m.label} />
                  </div>
                ))
              ) : (
                <div className="cut bg-nuit p-6 text-givre/80">Les numéros Mobile Money seront affichés ici très bientôt.</div>
              )}
              <p className="text-sm text-givre/60">Envoie depuis ton application MoMo ou Moov Money. Rien ne transite par ce site.</p>
            </div>
          </div>
        </section>

        <footer className="border-t border-ligne">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-10 text-sm text-givre/60 sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <p className="font-serif text-lg italic text-givre/80">Memento mori, memento vivere.</p>
            <nav className="flex gap-5">
              <Link href="/mentions-legales" className="hover:text-os">Mentions légales</Link>
              <Link href="/confidentialite" className="hover:text-os">Confidentialité</Link>
            </nav>
          </div>
        </footer>
      </main>
    </>
  );
}
