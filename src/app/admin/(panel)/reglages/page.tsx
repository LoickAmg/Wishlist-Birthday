import { requireAdmin } from "@/lib/auth";
import { getCategories, getProfileAttributes, getSettings } from "@/lib/queries";
import { forgetAttribute } from "../../actions";
import { SettingsForm } from "@/components/admin/settings-form";

// Page derrière une session : elle attend la vérification serveur, la navigation ne peut pas être instantanée.
export const instant = false;

export default async function ReglagesPage() {
  await requireAdmin();
  const [settings, profile, categories] = await Promise.all([getSettings(), getProfileAttributes(), getCategories()]);
  const byCat = categories
    .map((c) => ({ ...c, values: profile.filter((p) => p.categoryId === c.id) }))
    .filter((c) => c.values.length > 0);

  return (
    <div className="flex flex-col gap-10">
      <h1 className="-skew-x-6 font-display text-5xl font-black uppercase leading-none tracking-tight">Réglages</h1>
      <SettingsForm
        initial={{
          ownerName: settings.ownerName,
          birthdayDay: settings.birthdayDay,
          birthdayMonth: settings.birthdayMonth,
          notifyMode: settings.notifyMode,
          notifyEmail: settings.notifyEmail ?? "",
          defaultCurrency: settings.defaultCurrency,
          momoMtn: settings.momoMtn ?? "",
          momoMoov: settings.momoMoov ?? "",
          momoName: settings.momoName ?? "",
          quote: settings.quote,
        }}
      />

      <section className="flex flex-col gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">Ce que le formulaire a retenu</h2>
          <p className="text-sm text-givre/70">
            Ces valeurs pré-remplissent les nouveaux items de la même catégorie. Retire celles qui ne sont plus vraies (ancienne pointure, par exemple).
          </p>
        </div>
        {byCat.length === 0 ? (
          <p className="text-givre/60">Rien pour l&apos;instant : les valeurs s&apos;apprennent quand tu enregistres un item.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {byCat.map((c) => (
              <div key={c.id} className="cut cut-sm bg-nuit p-4">
                <p className="font-display text-lg font-extrabold uppercase tracking-wide">{c.name}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {c.values.map((v) => (
                    <li key={`${v.key}-${v.value}`}>
                      <form action={forgetAttribute} className="flex items-center gap-1 bg-nuit-2 py-1 pl-3 pr-1 text-sm">
                        <input type="hidden" name="categoryId" value={c.id} />
                        <input type="hidden" name="key" value={v.key} />
                        <input type="hidden" name="value" value={v.value} />
                        <span className="text-givre/60">{c.attributeSchema.find((f) => f.key === v.key)?.label ?? v.key} :</span>
                        <span className="font-semibold">{v.value}</span>
                        <button type="submit" className="px-2 text-givre/50 hover:text-danger" aria-label={`Oublier ${v.value}`}>
                          ×
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
