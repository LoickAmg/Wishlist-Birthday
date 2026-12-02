import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { LoginForm } from "./login-form";

// Page derrière une session : elle attend la vérification serveur, la navigation ne peut pas être instantanée.
export const instant = false;

export default async function ConnexionPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <>
      <h1 className="font-display text-3xl font-black uppercase tracking-wide">Administration</h1>
      <p className="mb-6 mt-1 text-sm text-givre/70">Accès réservé au propriétaire de la liste.</p>
      <LoginForm />
    </>
  );
}
