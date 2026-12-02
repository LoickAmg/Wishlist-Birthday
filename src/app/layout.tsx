import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Instrument_Serif, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

// Titres : condensée, rythmée comme un menu de jeu, lisible en très grand (compte à rebours).
const shoulders = Big_Shoulders({ variable: "--font-shoulders", subsets: ["latin"], display: "swap", adjustFontFallback: false, fallback: ["Arial Narrow", "sans-serif"] });
// Citations : italique d'inscription, côté vanité / memento mori.
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});
// Texte courant : sobre et très lisible sur mobile.
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"], display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Wishlist d'anniversaire", template: "%s · Wishlist" },
  description: "Les idées de cadeaux pour mon anniversaire du 7 janvier, et le temps qu'il reste.",
  openGraph: {
    title: "Wishlist d'anniversaire",
    description: "Les idées de cadeaux pour le 7 janvier.",
    locale: "fr_FR",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#050a14",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${shoulders.variable} ${instrument.variable} ${hanken.variable} antialiased`}>
      <body className="grain min-h-dvh bg-abysse text-os">{children}</body>
    </html>
  );
}
