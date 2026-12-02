# Wishlist d'anniversaire

Liste de souhaits pour le 7 janvier : compte à rebours, cadeaux réservables sans compte, participation par Mobile Money, et une administration pensée pour ajouter un item en quelques secondes.

Direction artistique « Le Sablier bleu » : memento mori et menus de jeu, en bleu profond, blanc cassé et noir.

## Fonctionnalités

- Compte à rebours jusqu'au 7 janvier (heure du Bénin), sablier qui se vide au fil de l'année, écran spécial le jour même.
- Liste filtrable par catégorie, fiche détaillée, réservation « Je le réserve » ou « Déjà offert », annulation depuis l'appareil qui a réservé.
- Offrir autrement : numéros MTN MoMo et Moov Money, bouton copier. Aucun paiement ne passe par le site.
- Administration avec double authentification (mot de passe + code TOTP).
- Ajout express : coller le lien d'une page produit remplit le titre, le prix, les images, la catégorie et la source.
- Attributs appris par catégorie : la pointure, la taille ou la marque déjà saisies se pré-remplissent.
- Sources réutilisables (sites, magasins, contacts), notes privées, images par lien ou depuis l'appareil (compressées avant l'envoi).
- E-mail à chaque réservation : anonyme par défaut, détaillé ou résumé quotidien au choix.

## Lancer en local

Aucune base à installer : sans `DATABASE_URL`, une base Postgres embarquée (PGlite) est créée dans `.data/`.

```powershell
npm install
npm run db:migrate
npm run admin:create -- ton@email.com
npm run dev
```

`admin:create` demande le mot de passe (12 caractères minimum) sans l'afficher, puis affiche un QR code à scanner avec une application d'authentification (Aegis, 2FAS, Google Authenticator…). Relancer la commande remplace le compte et ferme toutes les sessions.

Administration : `http://localhost:3000/admin` (aucun lien public n'y mène).

## Mise en ligne (Vercel + Neon, offres gratuites)

1. **Neon** : créer un projet, copier la chaîne de connexion « pooled ».
2. **Vercel** : importer le dépôt, puis dans *Settings → Environment Variables* renseigner les variables de `.env.example` (au minimum `DATABASE_URL`, `IP_SALT`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`).
3. **Vercel Blob** : *Storage → Create → Blob*, relier au projet (ajoute `BLOB_READ_WRITE_TOKEN`).
4. Depuis ton PC, avec la chaîne Neon (ces deux commandes ignorent `.env.production.local` : la base visée est celle de `DATABASE_URL` dans la fenêtre, sinon la base locale) :

   ```powershell
   $env:DATABASE_URL = "postgresql://…"
   npm run db:migrate
   npm run admin:create -- ton@email.com
   ```

5. Facultatif mais recommandé : **Resend** (`RESEND_API_KEY`) pour les e-mails, **Cloudflare Turnstile** (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`) contre les réservations automatiques.

## Ajouter des items en lot

Pour remplir la liste d'un coup (infos + photos du PC), copier `import/exemple.json` en `import/items.json`, mettre les photos dans `import/photos/`, puis :

```powershell
npm run items:import -- import/items.json
```

Sans option, la commande affiche seulement un aperçu et signale les erreurs (catégorie inconnue, photo introuvable). `--ecrire` enregistre dans la base locale ; `--prod --ecrire` enregistre sur le site en ligne, avec `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `NEXT_PUBLIC_SITE_URL` et `CRON_SECRET` dans `.env.production.local` (jamais versionné). Les photos sont réduites à 1600 px en WebP, les sources retrouvées par leur nom ou créées (site web et téléphone pour chacune), les attributs appris par catégorie. Un titre déjà présent est ignoré : on peut relancer sans doublon. Avec `--completer`, un item déjà présent est mis à jour : prix (`prix` et `prixMax` pour une fourchette), description, note privée ajoutée, photos à la suite des siennes, sources reliées ou mises à jour. Le dossier `import/` n'est pas versionné, sauf l'exemple.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` | Construction de production |
| `npm run lint` / `npm run typecheck` | Contrôles |
| `npm run db:generate` | Nouvelle migration après une modification de `src/db/schema.ts` |
| `npm run db:migrate` | Applique les migrations et les catégories de départ |
| `npm run admin:create -- e-mail` | Crée ou remplace le compte administrateur |
| `npm run items:import -- fichier.json` | Ajoute des items en lot (aperçu, `--ecrire`, `--prod`) |

## Sécurité

- Pages et actions d'administration vérifiées côté serveur, session en cookie `httpOnly` / `SameSite=Strict`, expirée après 7 jours, révoquée à la déconnexion, pages jamais mises en cache.
- Mot de passe haché (Argon2id), double authentification obligatoire, verrouillage progressif après 5 échecs, message d'erreur unique.
- Base accessible seulement depuis le serveur ; RLS activée sur toutes les tables.
- Limitation de débit des réservations et des connexions, stockée en base.
- Import de liens protégé contre les requêtes vers des adresses internes (SSRF), images envoyées vérifiées par leur contenu réel.
- Adresses IP jamais stockées en clair (empreinte hachée, effacée après 30 jours), réservations supprimées à partir du 1er février.

## Crédits

Icônes : [Papicons](https://github.com/PapillonApp/Papicons) (licence MIT). Icônes cadeau, copier et envoyer dessinées dans le même style.
Polices : Big Shoulders, Instrument Serif, Hanken Grotesk (Google Fonts, licence OFL).
