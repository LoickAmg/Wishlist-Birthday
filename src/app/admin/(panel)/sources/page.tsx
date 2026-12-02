import { requireAdmin } from "@/lib/auth";
import { getSources } from "@/lib/queries";
import { deleteSource } from "../../actions";
import { SourceForm } from "@/components/admin/source-form";
import { ConfirmButton } from "@/components/admin/confirm-button";

// Page derrière une session : elle attend la vérification serveur, la navigation ne peut pas être instantanée.
export const instant = false;

const KIND = { site: "Site", contact: "Contact", magasin: "Magasin" } as const;

export default async function SourcesPage() {
  await requireAdmin();
  const sources = await getSources();
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="-skew-x-6 font-display text-5xl font-black uppercase leading-none tracking-tight">Sources</h1>
        <p className="mt-2 max-w-xl text-sm text-givre/70">
          Sites, magasins et contacts réutilisables, avec site web et téléphone pour chacun. Les plus récemment utilisés apparaissent en premier dans le formulaire d&apos;item. Les
          téléphones et notes restent privés.
        </p>
      </div>
      <SourceForm />
      {sources.length === 0 ? (
        <p className="text-givre/60">Aucune source enregistrée. Elles se créent aussi automatiquement quand tu importes un lien produit.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sources.map((s) => (
            <li key={s.id} className="cut cut-sm flex flex-wrap items-center gap-4 bg-nuit p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.name}</p>
                <p className="truncate text-sm text-givre/60">
                  {KIND[s.kind]}
                  {s.url && ` · ${s.url}`}
                  {s.phone && ` · ${s.phone}`}
                  {s.privateNote && ` · ${s.privateNote}`}
                </p>
              </div>
              <form action={deleteSource}>
                <input type="hidden" name="id" value={s.id} />
                <ConfirmButton message={`Supprimer la source « ${s.name} » ? Elle sera retirée de tous les items.`} label={`Supprimer ${s.name}`} />
              </form>
              <details className="w-full [&[open]>summary]:mb-3">
                <summary className="cursor-pointer text-sm font-semibold text-azur">Modifier (site, téléphone, note)</summary>
                <SourceForm initial={{ id: s.id, kind: s.kind, name: s.name, url: s.url, phone: s.phone, privateNote: s.privateNote ?? "" }} />
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
