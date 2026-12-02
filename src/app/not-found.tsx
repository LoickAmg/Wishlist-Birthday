import Link from "next/link";
import { Hourglass } from "@/components/art";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-start justify-center gap-6 px-5">
      <Hourglass ratio={1} className="h-32 text-givre" id="nf-hg" />
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-azur">Erreur 404</p>
      <h1 className="-skew-x-6 font-display text-6xl font-black uppercase leading-[0.88] tracking-tight sm:text-7xl">Cette page n&apos;existe pas</h1>
      <p className="font-serif text-2xl italic text-givre">Le temps passe, les liens aussi.</p>
      <Link
        href="/"
        className="cut cut-sm bg-cobalt px-6 py-3.5 font-display text-lg font-extrabold uppercase tracking-wider text-os transition-colors hover:bg-azur hover:text-abysse"
      >
        Revenir à la liste
      </Link>
    </main>
  );
}
