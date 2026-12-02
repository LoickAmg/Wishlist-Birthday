import { redirect } from "next/navigation";
import { getPendingAdminId } from "@/lib/auth";
import { TotpForm } from "./totp-form";

// Page derrière une session : elle attend la vérification serveur, la navigation ne peut pas être instantanée.
export const instant = false;

export default async function A2fPage() {
  if (!(await getPendingAdminId())) redirect("/admin/connexion");
  return (
    <>
      <h1 className="font-display text-3xl font-black uppercase tracking-wide">Double vérification</h1>
      <p className="mb-6 mt-1 text-sm text-givre/70">Saisis le code à 6 chiffres affiché dans ton application d&apos;authentification.</p>
      <TotpForm />
    </>
  );
}
