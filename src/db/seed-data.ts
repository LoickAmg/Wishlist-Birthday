import type { AttributeField } from "./schema";

const size: AttributeField = {
  key: "taille",
  label: "Taille",
  type: "select",
  options: ["XS", "S", "M", "L", "XL", "XXL", "3XL"],
};
const brand: AttributeField = { key: "marque", label: "Marque", type: "text", placeholder: "Nike, Uniqlo…" };
const color: AttributeField = { key: "couleur", label: "Couleur", type: "text", placeholder: "Noir, bleu nuit…" };

/** Catégories de départ, avec les attributs que le formulaire retient et pré-remplit. */
export const DEFAULT_CATEGORIES: { slug: string; name: string; attributeSchema: AttributeField[] }[] = [
  {
    slug: "chaussures",
    name: "Chaussures",
    attributeSchema: [
      { key: "pointure", label: "Pointure (EU)", type: "text", placeholder: "44" },
      brand,
      color,
    ],
  },
  { slug: "vetements", name: "Vêtements", attributeSchema: [size, brand, color] },
  {
    slug: "accessoires",
    name: "Accessoires",
    attributeSchema: [brand, color, { key: "tour-poignet", label: "Tour de poignet", type: "text" }],
  },
  {
    slug: "tech",
    name: "Tech",
    attributeSchema: [
      brand,
      { key: "modele", label: "Modèle", type: "text" },
      { key: "stockage", label: "Stockage", type: "text", placeholder: "256 Go" },
      color,
    ],
  },
  { slug: "jeux", name: "Jeux vidéo", attributeSchema: [{ key: "plateforme", label: "Plateforme", type: "text", placeholder: "PS5, PC…" }, { key: "edition", label: "Édition", type: "text" }] },
  { slug: "livres", name: "Livres", attributeSchema: [{ key: "auteur", label: "Auteur", type: "text" }, { key: "format", label: "Format", type: "select", options: ["Broché", "Poche", "Relié", "Numérique", "Audio"] }, { key: "langue", label: "Langue", type: "select", options: ["Français", "Anglais"] }] },
  { slug: "parfums", name: "Parfums et soins", attributeSchema: [brand, { key: "contenance", label: "Contenance", type: "text", placeholder: "100 ml" }] },
  { slug: "maison", name: "Maison et bureau", attributeSchema: [brand, color] },
  { slug: "experiences", name: "Expériences", attributeSchema: [{ key: "lieu", label: "Lieu", type: "text" }, { key: "periode", label: "Période idéale", type: "text" }] },
  { slug: "abonnements", name: "Abonnements", attributeSchema: [{ key: "service", label: "Service", type: "text" }, { key: "duree", label: "Durée", type: "text", placeholder: "12 mois" }] },
  { slug: "autre", name: "Autre", attributeSchema: [] },
];

/** Mots-clés pour deviner la catégorie à partir d'un titre importé. */
export const CATEGORY_KEYWORDS: Record<string, string[]> = {
  chaussures: ["chaussure", "sneaker", "basket", "shoe", "boot", "botte", "sandale", "jordan", "air max", "dunk", "mocassin"],
  vetements: ["t-shirt", "tee", "chemise", "shirt", "pull", "hoodie", "sweat", "veste", "jacket", "pantalon", "jean", "short", "manteau", "polo"],
  accessoires: ["montre", "watch", "sac", "bag", "ceinture", "lunettes", "casquette", "bracelet", "portefeuille", "wallet", "chaîne"],
  tech: ["iphone", "samsung", "casque", "headphone", "écouteur", "airpods", "clavier", "keyboard", "souris", "mouse", "ssd", "laptop", "ordinateur", "écran", "monitor", "tablette", "ipad", "gpu", "manette"],
  jeux: ["ps5", "playstation", "xbox", "nintendo", "switch", "steam", "jeu vidéo", "game"],
  livres: ["livre", "book", "roman", "manga", "tome", "édition", "kindle"],
  parfums: ["parfum", "eau de toilette", "eau de parfum", "fragrance", "crème", "soin"],
  maison: ["lampe", "bureau", "chaise", "desk", "mug", "plante", "déco"],
  experiences: ["billet", "ticket", "concert", "voyage", "séjour", "restaurant", "massage", "cours"],
  abonnements: ["abonnement", "subscription", "netflix", "spotify", "game pass", "ps plus", "crunchyroll"],
};
