"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PublicItem } from "@/lib/queries";
import { displayPrice, formatRange, searchUrl, STATUS_LABEL } from "@/lib/format";
import { cancelReservation, reserveItem } from "@/app/actions/reservations";
import { Icon } from "@/components/icons";
import { Turnstile } from "./turnstile";

type Props = { item: PublicItem | null; categoryName: string; onClose: () => void; turnstileSiteKey?: string };

const KEY = (id: string) => `wl-resa:${id}`;

// Jetons d'annulation gardés dans ce navigateur (localStorage), lus sans effet de bord au rendu.
const storageListeners = new Set<() => void>();
function subscribeStorage(cb: () => void) {
  storageListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    storageListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function writeToken(id: string, value: string | null) {
  if (value) localStorage.setItem(KEY(id), value);
  else localStorage.removeItem(KEY(id));
  storageListeners.forEach((l) => l());
}
function useStoredToken(id: string | undefined) {
  return useSyncExternalStore(
    subscribeStorage,
    () => (id ? localStorage.getItem(KEY(id)) : null),
    () => null,
  );
}

export function ItemDialog({ item, categoryName, onClose, turnstileSiteKey }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [captcha, setCaptcha] = useState<string | undefined>();
  const [message, setMessage] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [imgIdx, setImgIdx] = useState(0);
  const token = useStoredToken(item?.id);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);

  if (!item) return <dialog ref={ref} className="hidden" />;

  const price = displayPrice(item);
  // Les sources les moins chères d'abord ; celles sans prix à la fin.
  const sources = [...item.sources].sort((a, b) => (a.priceCents ?? Infinity) - (b.priceCents ?? Infinity));
  const attrs = Object.entries(item.attributes ?? {});
  const available = item.status === "disponible";

  const close = () => {
    setMessage(null);
    setImgIdx(0);
    onClose();
  };

  const reserve = (status: "reserve" | "offert") =>
    start(async () => {
      setMessage(null);
      const res = await reserveItem({ itemId: item.id, status, guestName: name || undefined, turnstileToken: captcha });
      if (res.ok) {
        writeToken(item.id, res.token);
        setMessage({
          tone: "ok",
          text:
            status === "reserve"
              ? "C'est noté, il est réservé pour toi. Tu peux annuler depuis cet appareil."
              : "Merci ! Il est marqué comme déjà offert.",
        });
      } else {
        setMessage({ tone: "err", text: res.error });
      }
      router.refresh();
    });

  const cancel = () =>
    start(async () => {
      if (!token) return;
      const res = await cancelReservation({ itemId: item.id, token });
      if (res.ok) {
        writeToken(item.id, null);
        setMessage({ tone: "ok", text: "Réservation annulée. L'item est de nouveau disponible." });
      } else {
        setMessage({ tone: "err", text: res.error ?? "Annulation impossible." });
      }
      router.refresh();
    });

  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      aria-labelledby="item-title"
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto bg-transparent p-0 text-os backdrop:bg-encre/75 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-3xl open:animate-[sheet_260ms_cubic-bezier(0.16,1,0.3,1)]"
    >
      <div className="cut relative bg-nuit">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="absolute right-3 top-3 z-10 grid size-11 place-items-center bg-abysse/80 text-os backdrop-blur transition-colors hover:bg-cobalt"
          aria-label="Fermer"
        >
          <Icon name="close" size={22} />
        </button>

        <div className="grid sm:grid-cols-[1.1fr_1fr]">
          <div className="relative bg-nuit-2">
            {item.images.length > 0 ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.images[imgIdx]?.url}
                  alt={item.images[imgIdx]?.alt || item.title}
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover sm:h-full sm:aspect-auto"
                />
                {item.images.length > 1 && (
                  <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2">
                    {item.images.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setImgIdx(i)}
                        aria-label={`Image ${i + 1}`}
                        aria-current={i === imgIdx}
                        className={`h-1.5 w-7 -skew-x-12 transition-colors ${i === imgIdx ? "bg-os" : "bg-os/30"}`}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="grid aspect-square place-items-center text-azur/40">
                <Icon name="gift" size={80} />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-5 p-6 sm:p-8">
            <div>
              <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-azur">{categoryName}</p>
              <h2 id="item-title" className="mt-2 font-display text-4xl font-black uppercase leading-[0.95] tracking-wide">
                {item.title}
              </h2>
              <p className="mt-2 tabular text-lg text-givre">{price ?? "Prix libre"}</p>
            </div>

            {item.description && <p className="whitespace-pre-line leading-relaxed text-givre/85">{item.description}</p>}

            {attrs.length > 0 && (
              <dl className="grid grid-cols-2 gap-2">
                {attrs.map(([k, v]) => (
                  <div key={k} className="bg-abysse/60 p-3 ring-1 ring-inset ring-ligne">
                    <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-givre/60">{k.replace(/-/g, " ")}</dt>
                    <dd className="mt-0.5 font-display text-xl font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            )}

            <div>
                <p className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-givre/60">Où le trouver</p>
                {sources.length === 0 && (
                  <p className="mb-3 text-givre/80">Pas d&apos;adresse imposée : trouve-le où tu préfères.</p>
                )}
                {sources.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {sources.map((s, i) => {
                    const p = formatRange(s.priceCents, s.priceMaxCents, s.currency ?? item.currency);
                    const label = (
                      <>
                        <span className="font-semibold">{s.name}</span>
                        {p && <span className="tabular text-givre/70"> · {p}</span>}
                        {s.kind === "contact" && <span className="text-givre/60"> · demande-moi son contact</span>}
                      </>
                    );
                    return (
                      <li key={i}>
                        {s.url ? (
                          <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="group inline-flex items-center gap-2 text-os underline decoration-azur/50 underline-offset-4 hover:decoration-azur">
                            {label}
                            <Icon name="external" size={16} className="text-azur" />
                          </a>
                        ) : (
                          <span className="text-os">{label}</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
                )}
                <a
                  href={searchUrl(item.title, item.attributes)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={`inline-flex items-center gap-2 text-sm text-givre/80 underline decoration-ligne underline-offset-4 hover:text-os hover:decoration-azur ${sources.length ? "mt-3" : ""}`}
                >
                  <Icon name="search" size={16} className="text-azur" />
                  {sources.length ? "Ou cherche ailleurs" : "Chercher en ligne"}
                </a>
              </div>

            <div className="mt-auto border-t border-ligne pt-5">
              {available ? (
                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm text-givre/80">Ton prénom (facultatif)</span>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      maxLength={40}
                      autoComplete="given-name"
                      className="cut cut-sm bg-abysse px-4 py-3 text-os outline-none placeholder:text-givre/40 focus-visible:outline-azur"
                      placeholder="Pour qu'il sache de qui ça vient… ou pas"
                    />
                  </label>
                  {turnstileSiteKey && <Turnstile siteKey={turnstileSiteKey} onToken={setCaptcha} />}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={pending || (Boolean(turnstileSiteKey) && !captcha)}
                      onClick={() => reserve("reserve")}
                      className="cut cut-sm flex-1 bg-cobalt px-5 py-3.5 font-display text-lg font-extrabold uppercase tracking-wider text-os transition-[transform,background-color] duration-150 hover:bg-azur hover:text-abysse active:scale-[0.97] disabled:cursor-wait disabled:opacity-50"
                    >
                      {pending ? "Un instant…" : "Je le réserve"}
                    </button>
                    <button
                      type="button"
                      disabled={pending || (Boolean(turnstileSiteKey) && !captcha)}
                      onClick={() => reserve("offert")}
                      className="cut cut-sm px-5 py-3.5 font-display text-lg font-bold uppercase tracking-wider text-givre ring-1 ring-inset ring-ligne transition-[transform,color] duration-150 hover:text-os active:scale-[0.97] disabled:opacity-50"
                    >
                      Déjà offert
                    </button>
                  </div>
                  <p className="text-xs text-givre/55">La réservation évite les doublons. Elle reste anonyme si tu ne mets pas de prénom.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="font-display text-2xl font-extrabold uppercase tracking-wide text-azur">
                    {token ? (item.status === "offert" ? "Offert par toi" : "Réservé par toi") : STATUS_LABEL[item.status]}
                  </p>
                  <p className="text-givre/75">
                    {token ? "Merci. Personne d'autre ne pourra le prendre." : "Quelqu'un s'en occupe déjà. Jette un œil aux autres idées."}
                  </p>
                  {token && (
                    <button
                      type="button"
                      onClick={cancel}
                      disabled={pending}
                      className="self-start text-sm text-givre underline decoration-danger/60 underline-offset-4 hover:text-os disabled:opacity-50"
                    >
                      {pending ? "Annulation…" : "C'était moi : annuler ma réservation"}
                    </button>
                  )}
                </div>
              )}
              {message && (
                <p role="status" className={`mt-3 text-sm ${message.tone === "ok" ? "text-azur" : "text-danger"}`}>
                  {message.text}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
