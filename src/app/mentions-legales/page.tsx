import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = { title: "Mentions légales" };

const editor = process.env.NEXT_PUBLIC_LEGAL_NAME ?? "Mahouna";
const contact = process.env.NEXT_PUBLIC_LEGAL_EMAIL;

export default function MentionsLegales() {
  return (
    <ProsePage title="Mentions légales">
      <section>
        <h2>Éditeur</h2>
        <p>
          Ce site personnel est édité par {editor}, à titre privé et non commercial.
          {contact && (
            <>
              {" "}
              Contact : <a href={`mailto:${contact}`}>{contact}</a>.
            </>
          )}
        </p>
      </section>
      <section>
        <h2>Hébergement</h2>
        <p>Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis — vercel.com.</p>
      </section>
      <section>
        <h2>Contenu</h2>
        <p>
          Les images des produits proviennent des sites marchands cités en lien et restent la propriété de leurs auteurs. Elles servent
          uniquement à illustrer une idée de cadeau. Pour demander le retrait d&apos;une image, écris à l&apos;éditeur.
        </p>
      </section>
      <section>
        <h2>Paiements</h2>
        <p>Aucun paiement ne transite par ce site. Les numéros Mobile Money affichés permettent un envoi direct depuis ton propre compte.</p>
      </section>
    </ProsePage>
  );
}
