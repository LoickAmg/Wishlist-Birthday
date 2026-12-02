import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getCategories, getProfileAttributes, getSettings, getSources } from "@/lib/queries";
import { ItemEditor } from "@/components/admin/item-editor";

// Page derrière une session : elle attend la vérification serveur, la navigation ne peut pas être instantanée.
export const instant = false;

export default async function NewItemPage() {
  await requireAdmin();
  const [categories, sources, profile, settings] = await Promise.all([getCategories(), getSources(), getProfileAttributes(), getSettings()]);
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin" className="text-sm text-givre/70 hover:text-os">
        ← Tous les items
      </Link>
      <h1 className="-skew-x-6 font-display text-5xl font-black uppercase leading-none tracking-tight">Nouvel item</h1>
      <ItemEditor categories={categories} sources={sources} profile={profile} defaultCurrency={settings.defaultCurrency} />
    </div>
  );
}
