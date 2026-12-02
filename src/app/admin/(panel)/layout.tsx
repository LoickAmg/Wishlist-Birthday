import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../auth-actions";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

const NAV = [
  { href: "/admin", label: "Items", icon: "list" },
  { href: "/admin/sources", label: "Sources", icon: "link" },
  { href: "/admin/reglages", label: "Réglages", icon: "settings" },
] as const;

/** Vérifie la session côté serveur avant d'afficher quoi que ce soit. */
async function Guard({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-ligne bg-abysse/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-6 sm:px-8">
          <Link href="/admin" className="font-display text-xl font-black uppercase tracking-wider">
            Wishlist<span className="text-azur">.</span>
          </Link>
          <nav className="flex flex-1 gap-1 overflow-x-auto">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-givre/80 transition-colors hover:text-os">
                <Icon name={n.icon} size={18} />
                <span className="hidden sm:inline">{n.label}</span>
              </Link>
            ))}
          </nav>
          <Link href="/" target="_blank" className="hidden text-sm text-givre/70 hover:text-os sm:block">
            Voir le site
          </Link>
          <form action={logout}>
            <button type="submit" className="flex items-center gap-2 px-3 py-2 text-sm text-givre/80 hover:text-os" aria-label="Se déconnecter">
              <Icon name="logout" size={18} />
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <Suspense fallback={<PanelSkeleton />}>
          <Guard>{children}</Guard>
        </Suspense>
      </main>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Chargement">
      <div className="h-12 w-56 animate-pulse bg-nuit" />
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="cut h-20 animate-pulse bg-nuit/70" />
      ))}
    </div>
  );
}
