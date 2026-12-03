"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { AttributeField } from "@/db/schema";
import { importFromUrl, saveItem } from "@/app/admin/actions";
import { Icon } from "@/components/icons";
import { FormError, ghostBtn, inputCls, labelCls, primaryBtn } from "./ui";
import { compressImage } from "@/lib/compress-image";

type Category = { id: string; slug: string; name: string; attributeSchema: AttributeField[] };
type Source = { id: string; kind: "site" | "contact" | "magasin"; name: string; url: string | null; phone: string | null };
type ProfileAttr = { categoryId: string; key: string; value: string };
type ImageRef = { url: string; origin: "upload" | "lien" | "recherche" | "import" };
type SourceLink = {
  key: string;
  sourceId?: string;
  create?: { kind: Source["kind"]; name: string; url?: string; phone?: string };
  price: string;
  /** Haut de la fourchette, vide pour un prix unique. */
  priceMax: string;
  currency: string;
  url: string;
  note: string;
};

export type EditorItem = {
  id: string;
  title: string;
  description: string;
  categoryId: string | null;
  price: string;
  priceMax: string;
  currency: string;
  priority: number;
  status: "disponible" | "reserve" | "offert";
  isSecret: boolean;
  privateNotes: string;
  attributes: Record<string, string>;
  images: ImageRef[];
  sources: SourceLink[];
};

type Props = {
  item?: EditorItem;
  categories: Category[];
  sources: Source[];
  profile: ProfileAttr[];
  defaultCurrency: string;
};

const CURRENCIES = ["XOF", "EUR", "USD", "GBP", "NGN", "GHS"];
const PRIORITIES = [
  { v: 1, label: "Si l'occasion se présente" },
  { v: 2, label: "Ça me ferait plaisir" },
  { v: 3, label: "Mon préféré" },
];
const KIND_LABEL = { site: "Site", contact: "Contact", magasin: "Magasin" } as const;

let keySeq = 0;
const newKey = () => `k${++keySeq}`;

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
const MAX_IMAGES = 12;
/** Vercel refuse les envois de plus de 4,5 Mo : marge pour le reste du formulaire. */
const MAX_SEND_BYTES = 3.8 * 1024 * 1024;

export function ItemEditor({ item, categories, sources, profile, defaultCurrency }: Props) {
  const [state, formAction, saving] = useActionState(saveItem, undefined);
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [categoryId, setCategoryId] = useState<string | null>(item?.categoryId ?? null);
  const [price, setPrice] = useState(item?.price ?? "");
  const [priceMax, setPriceMax] = useState(item?.priceMax ?? "");
  const [currency, setCurrency] = useState(item?.currency ?? defaultCurrency);
  const [priority, setPriority] = useState(item?.priority ?? 2);
  const [status, setStatus] = useState(item?.status ?? "disponible");
  const [isSecret, setIsSecret] = useState(item?.isSecret ?? false);
  const [privateNotes, setPrivateNotes] = useState(item?.privateNotes ?? "");
  const [attributes, setAttributes] = useState<Record<string, string>>(item?.attributes ?? {});
  const [images, setImages] = useState<ImageRef[]>(item?.images ?? []);
  const [links, setLinks] = useState<SourceLink[]>(item?.sources ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [preparing, setPreparing] = useState(0);
  const [fileMsg, setFileMsg] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [importMsg, setImportMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [importing, startImport] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const category = categories.find((c) => c.id === categoryId) ?? null;

  /** Valeurs déjà connues pour un attribut de la catégorie, la plus récente en premier. */
  const known = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of profile) {
      if (p.categoryId !== categoryId) continue;
      const list = map.get(p.key) ?? [];
      if (!list.includes(p.value)) list.push(p.value);
      map.set(p.key, list);
    }
    return map;
  }, [profile, categoryId]);

  /** Choisir une catégorie pré-remplit ses attributs avec ce qui a déjà été saisi (pointure, taille…). */
  const pickCategory = (id: string | null) => {
    setCategoryId(id);
    const cat = categories.find((c) => c.id === id);
    if (!cat) return;
    setAttributes((prev) => {
      const next = { ...prev };
      for (const f of cat.attributeSchema) {
        if (next[f.key]) continue;
        const last = profile.find((p) => p.categoryId === id && p.key === f.key)?.value;
        if (last) next[f.key] = last;
      }
      return next;
    });
  };

  // Garde le champ fichier synchronisé avec la liste affichée (on peut retirer un fichier).
  useEffect(() => {
    if (!fileInput.current) return;
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    fileInput.current.files = dt.files;
  }, [files]);

  // Photos choisies ou glissées : compressées dans le navigateur puis ajoutées à la file d'envoi.
  const addFiles = async (list: File[]) => {
    const accepted = list.filter((f) => ACCEPTED.includes(f.type));
    const room = MAX_IMAGES - images.length - files.length;
    const ignored = list.length - accepted.length;
    const kept = accepted.slice(0, Math.max(0, room));
    const notes: string[] = [];
    if (ignored > 0) notes.push(`${ignored} fichier${ignored > 1 ? "s ignorés" : " ignoré"} (ce n'est pas une image reconnue)`);
    if (accepted.length > kept.length) notes.push(`${MAX_IMAGES} images au maximum par item`);
    setFileMsg(notes.length ? `${notes.join(" ; ")}.` : null);
    if (!kept.length) return;
    setPreparing((n) => n + kept.length);
    try {
      const picked = await Promise.all(kept.map((f) => compressImage(f)));
      setFiles((f) => [...f, ...picked.filter((p) => !f.some((x) => x.name === p.name && x.size === p.size))].slice(0, MAX_IMAGES));
    } finally {
      setPreparing((n) => n - kept.length);
    }
  };
  const pendingBytes = files.reduce((n, f) => n + f.size, 0);
  const tooHeavy = pendingBytes > MAX_SEND_BYTES;

  const previews = useMemo(() => files.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })), [files]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const runImport = () =>
    startImport(async () => {
      setImportMsg(null);
      const res = await importFromUrl(productUrl);
      if (!res.ok) {
        setImportMsg({ tone: "err", text: res.error });
        return;
      }
      const d = res.data;
      const filled: string[] = [];
      if (d.title && !title) {
        setTitle(d.title);
        filled.push("titre");
      }
      if (d.description && !description) {
        setDescription(d.description);
        filled.push("description");
      }
      if (d.price != null && !price) {
        setPrice(String(d.price).replace(".", ","));
        if (d.currency) setCurrency(d.currency);
        filled.push("prix");
      }
      if (d.images.length) {
        setImages((prev) => [...prev, ...d.images.filter((u) => !prev.some((p) => p.url === u)).map((url) => ({ url, origin: "import" as const }))]);
        filled.push(`${d.images.length} image${d.images.length > 1 ? "s" : ""}`);
      }
      if (d.categorySlug && !categoryId) {
        const cat = categories.find((c) => c.slug === d.categorySlug);
        if (cat) {
          pickCategory(cat.id);
          filled.push(`catégorie ${cat.name}`);
        }
      }
      if (d.brand) setAttributes((a) => (a.marque ? a : { ...a, marque: d.brand! }));

      // Source : on réutilise un site déjà connu (même domaine), sinon on le crée.
      const host = new URL(d.url).hostname.replace(/^www\./, "");
      const existing = sources.find((s) => s.url && new URL(s.url).hostname.replace(/^www\./, "") === host);
      setLinks((prev) => {
        if (prev.some((l) => l.url === d.url)) return prev;
        const base = { key: newKey(), price: d.price != null ? String(d.price).replace(".", ",") : "", priceMax: "", currency: d.currency ?? currency, url: d.url, note: "" };
        return existing
          ? [...prev, { ...base, sourceId: existing.id }]
          : [...prev, { ...base, create: { kind: "site", name: d.siteName, url: `https://${new URL(d.url).hostname}` } }];
      });
      filled.push(existing ? `source ${existing.name}` : `nouvelle source ${d.siteName}`);
      setImportMsg({ tone: "ok", text: `Rempli : ${filled.join(", ")}. Vérifie puis enregistre.` });
    });

  const payload = JSON.stringify({
    id: item?.id,
    title,
    description,
    categoryId,
    price,
    priceMax,
    currency,
    priority,
    status,
    isSecret,
    privateNotes,
    attributes,
    images,
    sources: links.map((l) => ({
      sourceId: l.sourceId,
      create: l.create ? { ...l.create, url: l.create.url ?? "" } : undefined,
      price: l.price || undefined,
      priceMax: l.priceMax || undefined,
      currency: l.currency,
      url: l.url,
      note: l.note,
    })),
  });

  const moveImage = (i: number, dir: -1 | 1) =>
    setImages((prev) => {
      const next = [...prev];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const availableSources = sources.filter((s) => !links.some((l) => l.sourceId === s.id));

  return (
    <form action={formAction} className="flex flex-col gap-8">
      <input type="hidden" name="payload" value={payload} />

      {/* Ajout express */}
      <section className="cut bg-cobalt/15 p-5 ring-1 ring-inset ring-cobalt/40 sm:p-6">
        <p className="font-display text-xl font-extrabold uppercase tracking-wide">Ajout express</p>
        <p className="mt-1 text-sm text-givre/75">Colle le lien d&apos;une page produit : titre, prix, images et source se remplissent.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            value={productUrl}
            onChange={(e) => setProductUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (productUrl) runImport();
              }
            }}
            placeholder="https://www.nike.com/fr/t/…"
            className={inputCls}
            aria-label="Lien du produit"
          />
          <button type="button" onClick={runImport} disabled={!productUrl || importing} className={`${primaryBtn} shrink-0`}>
            <Icon name="sparkles" size={18} />
            {importing ? "Lecture…" : "Remplir"}
          </button>
        </div>
        {importMsg && (
          <p role="status" className={`mt-3 text-sm ${importMsg.tone === "ok" ? "text-givre" : "text-danger"}`}>
            {importMsg.text}
          </p>
        )}
      </section>

      {/* L'essentiel */}
      <section className="grid gap-5 sm:grid-cols-2">
        <label className={`${labelCls} sm:col-span-2`}>
          Titre
          <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={160} className={`${inputCls} font-display text-2xl font-bold`} />
        </label>

        <div className="sm:col-span-2">
          <p className="mb-2 text-sm text-givre/80">Catégorie</p>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pickCategory(categoryId === c.id ? null : c.id)}
                aria-pressed={categoryId === c.id}
                className={`-skew-x-12 px-3 py-1.5 text-sm font-semibold transition-colors duration-150 ${
                  categoryId === c.id ? "bg-cobalt text-os" : "bg-nuit text-givre/75 hover:text-os"
                }`}
              >
                <span className="inline-block skew-x-12">{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        {category && category.attributeSchema.length > 0 && (
          <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
            {category.attributeSchema.map((f) => {
              const values = known.get(f.key) ?? [];
              const listId = `attr-${f.key}`;
              return (
                <label key={f.key} className={labelCls}>
                  <span className="flex items-center justify-between">
                    {f.label}
                    {values.length > 0 && attributes[f.key] === values[0] && <span className="text-xs text-azur">pré-rempli</span>}
                  </span>
                  {f.type === "select" ? (
                    <select value={attributes[f.key] ?? ""} onChange={(e) => setAttributes((a) => ({ ...a, [f.key]: e.target.value }))} className={inputCls}>
                      <option value="">—</option>
                      {f.options?.map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <input
                        value={attributes[f.key] ?? ""}
                        onChange={(e) => setAttributes((a) => ({ ...a, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                        list={values.length ? listId : undefined}
                        maxLength={120}
                        className={inputCls}
                      />
                      {values.length > 0 && (
                        <datalist id={listId}>
                          {values.map((v) => (
                            <option key={v} value={v} />
                          ))}
                        </datalist>
                      )}
                    </>
                  )}
                </label>
              );
            })}
          </div>
        )}

        <label className={labelCls}>
          Prix estimé (facultatif ; deuxième case pour une fourchette)
          <div className="flex items-center gap-2">
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="8 000" className={`${inputCls} tabular min-w-0`} aria-label="Prix, ou bas de la fourchette" />
            <span className="text-sm text-givre/60">à</span>
            <input value={priceMax} onChange={(e) => setPriceMax(e.target.value)} inputMode="decimal" placeholder="9 000" className={`${inputCls} tabular min-w-0`} aria-label="Haut de la fourchette (facultatif)" />
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${inputCls} w-28`} aria-label="Devise">
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </label>

        <label className={labelCls}>
          Envie
          <select value={priority} onChange={(e) => setPriority(Number(e.target.value))} className={inputCls}>
            {PRIORITIES.map((p) => (
              <option key={p.v} value={p.v}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className={`${labelCls} sm:col-span-2`}>
          Description
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={2000} className={inputCls} />
        </label>
      </section>

      {/* Images */}
      <section
        className="flex flex-col gap-4"
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setDragging(false);
          void addFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">Images</h2>
        {(images.length > 0 || previews.length > 0) && (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {images.map((img, i) => (
              <li key={img.url} className="group relative aspect-square overflow-hidden bg-nuit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                {i === 0 && <span className="absolute left-0 top-0 bg-cobalt px-2 py-0.5 text-[0.65rem] font-bold uppercase">Couverture</span>}
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-abysse/85 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <button type="button" onClick={() => moveImage(i, -1)} className="px-2 py-1 text-xs" aria-label="Avancer l'image">
                    ←
                  </button>
                  <button type="button" onClick={() => setImages((p) => p.filter((_, j) => j !== i))} className="px-2 py-1 text-danger" aria-label="Retirer l'image">
                    <Icon name="trash" size={14} />
                  </button>
                  <button type="button" onClick={() => moveImage(i, 1)} className="px-2 py-1 text-xs" aria-label="Reculer l'image">
                    →
                  </button>
                </div>
              </li>
            ))}
            {previews.map((p, i) => (
              <li key={p.url} className="relative aspect-square overflow-hidden bg-nuit ring-1 ring-inset ring-azur/50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="h-full w-full object-cover" />
                <span className="absolute left-0 top-0 bg-abysse/85 px-2 py-0.5 text-[0.65rem] uppercase">À envoyer</span>
                <button
                  type="button"
                  onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}
                  className="absolute bottom-0 right-0 bg-abysse/85 px-2 py-1 text-danger"
                  aria-label={`Retirer ${p.name}`}
                >
                  <Icon name="trash" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Coller le lien d'une image"
            className={inputCls}
            aria-label="Lien d'une image"
          />
          <button
            type="button"
            className={`${ghostBtn} shrink-0`}
            disabled={!/^https?:\/\//.test(imageUrl)}
            onClick={() => {
              setImages((p) => (p.some((x) => x.url === imageUrl) ? p : [...p, { url: imageUrl, origin: "lien" }]));
              setImageUrl("");
            }}
          >
            <Icon name="link" size={18} /> Ajouter
          </button>
          <label className={`${ghostBtn} shrink-0 cursor-pointer`}>
            <Icon name="upload" size={18} /> Depuis l&apos;appareil
            <input
              ref={fileInput}
              type="file"
              name="files"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              multiple
              className="sr-only"
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                // Le champ est resynchronisé avec « files » juste après : on part de ce qui est nouveau.
                void addFiles(list.filter((f) => !files.some((x) => x.name === f.name && x.size === f.size)));
              }}
            />
          </label>
        </div>
        <button
          type="button"
          className={`cut-sm flex cursor-pointer flex-col items-center gap-1 border border-dashed px-4 py-6 text-center text-sm transition-colors ${
            dragging ? "border-azur bg-cobalt/20 text-os" : "border-ligne text-givre/75 hover:border-azur/60"
          }`}
          onClick={() => fileInput.current?.click()}
        >
          <Icon name="upload" size={22} />
          <span className="font-semibold">{dragging ? "Lâche les photos ici" : "Glisse plusieurs photos ici, ou clique pour les choisir"}</span>
          <span className="text-xs text-givre/55">
            {preparing > 0 ? `Préparation de ${preparing} photo${preparing > 1 ? "s" : ""}…` : `${images.length + files.length} / ${MAX_IMAGES} images`}
          </span>
        </button>
        {fileMsg && <p className="text-sm text-givre/75">{fileMsg}</p>}
        {tooHeavy && (
          <p className="text-sm text-danger">
            Ces photos pèsent {(pendingBytes / 1024 / 1024).toFixed(1)} Mo : c&apos;est trop pour un seul envoi. Retire-en quelques-unes, enregistre,
            puis ajoute les autres.
          </p>
        )}
        <p className="text-xs text-givre/55">JPEG, PNG, WebP, AVIF ou GIF, 5 Mo maximum par image. La première image sert de couverture.</p>
      </section>

      {/* Sources */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">Où l&apos;acheter</h2>
          <p className="mt-1 text-sm text-givre/70">
            Facultatif. Ajoute autant de sources que tu veux, chacune avec son prix (ex. le même cardigan chez deux personnes). Sans source, les
            invités voient « trouve-le où tu préfères » avec un bouton de recherche.
          </p>
        </div>
        {links.length > 0 && (
          <ul className="flex flex-col gap-2">
            {links.map((l) => {
              const src = sources.find((s) => s.id === l.sourceId);
              const name = src?.name ?? l.create?.name ?? "";
              const kind = src?.kind ?? l.create?.kind ?? "site";
              const update = (patch: Partial<SourceLink>) => setLinks((p) => p.map((x) => (x.key === l.key ? { ...x, ...patch } : x)));
              return (
                <li key={l.key} className="cut cut-sm @container grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 bg-nuit p-3">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {l.create ? (
                        <input
                          value={l.create.name}
                          onChange={(e) => update({ create: { ...l.create!, name: e.target.value } })}
                          className="w-full bg-transparent font-semibold outline-none"
                          aria-label="Nom de la nouvelle source"
                        />
                      ) : (
                        name
                      )}
                    </p>
                    <p className="text-xs text-givre/60">
                      {KIND_LABEL[kind]}
                      {l.create && " · sera enregistrée pour la réutiliser"}
                    </p>
                  </div>
                  <button type="button" onClick={() => setLinks((p) => p.filter((x) => x.key !== l.key))} className="grid size-9 place-items-center text-givre/60 hover:text-danger" aria-label={`Retirer ${name}`}>
                    <Icon name="trash" size={16} />
                  </button>
                  <div className="col-span-2 flex items-center gap-2 @lg:max-w-md">
                    <input value={l.price} onChange={(e) => update({ price: e.target.value })} placeholder="Prix" inputMode="decimal" className={`${inputCls} tabular min-w-0 flex-1 py-2`} aria-label={`Prix chez ${name}, ou bas de la fourchette`} />
                    <span className="text-xs text-givre/60">à</span>
                    <input value={l.priceMax} onChange={(e) => update({ priceMax: e.target.value })} placeholder="max" inputMode="decimal" className={`${inputCls} tabular min-w-0 flex-1 py-2`} aria-label={`Prix maximum chez ${name} (facultatif)`} />
                    <select value={l.currency} onChange={(e) => update({ currency: e.target.value })} className={`${inputCls} flex-none basis-24 py-2`} aria-label="Devise">
                      {CURRENCIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2 grid gap-2 @lg:grid-cols-2">
                    <input
                      value={l.url}
                      onChange={(e) => update({ url: e.target.value })}
                      placeholder="Lien exact du produit (facultatif)"
                      className={`${inputCls} py-2`}
                      aria-label={`Lien du produit chez ${name}`}
                    />
                    <input
                      value={l.note}
                      onChange={(e) => update({ note: e.target.value })}
                      maxLength={300}
                      placeholder="Note privée (ex. taille dispo, à récupérer samedi)"
                      className={`${inputCls} py-2 text-sm`}
                      aria-label={`Note privée pour ${name}`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <AddSource
          available={availableSources}
          onAdd={(link) => setLinks((p) => [...p, { key: newKey(), price: "", priceMax: "", currency, url: "", note: "", ...link }])}
        />
      </section>

      {/* Réglages de l'item */}
      <section className="grid gap-5 sm:grid-cols-2">
        <label className={labelCls}>
          Statut
          <select value={status} onChange={(e) => setStatus(e.target.value as EditorItem["status"])} className={inputCls}>
            <option value="disponible">Disponible</option>
            <option value="reserve">Réservé</option>
            <option value="offert">Déjà offert</option>
          </select>
        </label>
        <label className="flex items-center gap-3 self-end py-3 text-sm text-givre/85">
          <input type="checkbox" checked={isSecret} onChange={(e) => setIsSecret(e.target.checked)} className="size-5 accent-[var(--color-cobalt)]" />
          Item secret (caché du public ; visible avec un code d&apos;accès au lot 2)
        </label>
        <label className={`${labelCls} sm:col-span-2`}>
          <span className="flex items-center gap-2">
            <Icon name="lock" size={16} /> Notes privées (visibles par toi seul)
          </span>
          <textarea value={privateNotes} onChange={(e) => setPrivateNotes(e.target.value)} rows={3} maxLength={4000} className={inputCls} />
        </label>
      </section>

      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-ligne bg-abysse/95 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8">
        <FormError message={state?.error} />
        <button type="submit" disabled={saving || !title.trim() || tooHeavy || preparing > 0} className={`${primaryBtn} sm:self-end`}>
          {saving ? "Enregistrement…" : item ? "Enregistrer les modifications" : "Ajouter à la liste"}
        </button>
      </div>
    </form>
  );
}

function AddSource({ available, onAdd }: { available: Source[]; onAdd: (l: Pick<SourceLink, "sourceId" | "create">) => void }) {
  const [mode, setMode] = useState<"idle" | "new">("idle");
  const [kind, setKind] = useState<Source["kind"]>("site");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [phone, setPhone] = useState("");

  if (mode === "new") {
    return (
      <div className="cut cut-sm grid gap-3 bg-nuit p-4 sm:grid-cols-2">
        <label className={labelCls}>
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value as Source["kind"])} className={inputCls}>
            <option value="site">Site</option>
            <option value="magasin">Magasin</option>
            <option value="contact">Contact (ex. mon cousin chez Zalando)</option>
          </select>
        </label>
        <label className={labelCls}>
          Nom
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={inputCls} placeholder={kind === "contact" ? "Mon cousin (Zalando)" : "Nike.com"} />
        </label>
        <label className={labelCls}>
          Site web
          <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" placeholder="https://…" className={inputCls} />
        </label>
        <label className={labelCls}>
          Téléphone (privé)
          <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} inputMode="tel" placeholder="+229 …" className={inputCls} />
        </label>
        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="button"
            disabled={!name.trim() || (url.trim() !== "" && !/^https?:\/\/\S+\.\S+/.test(url.trim()))}
            className={primaryBtn}
            onClick={() => {
              onAdd({ create: { kind, name: name.trim(), url: url.trim() || undefined, phone: phone.trim() || undefined } });
              setName("");
              setUrl("");
              setPhone("");
              setMode("idle");
            }}
          >
            Ajouter
          </button>
          <button type="button" className={ghostBtn} onClick={() => setMode("idle")}>
            Annuler
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {available.length > 0 && (
        <select
          value=""
          onChange={(e) => e.target.value && onAdd({ sourceId: e.target.value })}
          className={inputCls}
          aria-label="Ajouter une source enregistrée"
        >
          <option value="">Ajouter une source enregistrée…</option>
          {available.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {KIND_LABEL[s.kind]}
            </option>
          ))}
        </select>
      )}
      <button type="button" onClick={() => setMode("new")} className={`${ghostBtn} shrink-0`}>
        <Icon name="plus" size={18} /> Nouvelle source
      </button>
    </div>
  );
}
