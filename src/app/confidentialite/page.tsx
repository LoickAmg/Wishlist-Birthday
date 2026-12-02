import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = { title: "Confidentialité" };

export default function Confidentialite() {
  return (
    <ProsePage title="Confidentialité">
      <p>Ce site collecte le strict minimum. Il n&apos;utilise ni publicité, ni outil de mesure d&apos;audience, ni cookie de suivi.</p>
      <section>
        <h2>Quand tu réserves un cadeau</h2>
        <ul className="list-disc pl-5">
          <li>Ton prénom, seulement si tu choisis de l&apos;indiquer.</li>
          <li>
            Une empreinte de ton adresse IP, transformée de façon irréversible (hachage), pour limiter les abus. Ton adresse IP elle-même
            n&apos;est pas enregistrée.
          </li>
          <li>Un jeton d&apos;annulation gardé dans ton navigateur (stockage local), pour que toi seul puisses annuler ta réservation.</li>
        </ul>
      </section>
      <section>
        <h2>Vérification anti-robot</h2>
        <p>
          La réservation peut passer par Cloudflare Turnstile, qui vérifie que tu n&apos;es pas un robot sans cookie publicitaire. Voir la
          politique de confidentialité de Cloudflare.
        </p>
      </section>
      <section>
        <h2>Durée et droits</h2>
        <p>
          Les réservations sont supprimées après l&apos;anniversaire, au plus tard le 31 janvier. Tu peux demander à tout moment la
          suppression de ton prénom en écrivant à l&apos;éditeur (voir les mentions légales).
        </p>
      </section>
      <section>
        <h2>Cookie technique</h2>
        <p>Un seul cookie existe : celui de la session d&apos;administration, réservé au propriétaire du site.</p>
      </section>
    </ProsePage>
  );
}
