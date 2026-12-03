import Link from "next/link";

export function ProsePage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-16 sm:py-24">
      <Link href="/" className="text-sm font-semibold uppercase tracking-[0.25em] text-azur hover:text-os">
        ← Retour à la liste
      </Link>
      <h1 className="mt-6 -skew-x-6 font-display text-[clamp(2.25rem,13vw,3rem)] font-black uppercase leading-[0.9] tracking-tight sm:text-6xl">{title}</h1>
      <div className="mt-10 flex flex-col gap-6 leading-relaxed text-givre/85 [&_h2]:mt-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-extrabold [&_h2]:uppercase [&_h2]:tracking-wide [&_h2]:text-os [&_a]:text-azur [&_a]:underline">
        {children}
      </div>
    </main>
  );
}
