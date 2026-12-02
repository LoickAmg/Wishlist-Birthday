"use client";

import { useSyncExternalStore } from "react";
import { computeCountdown } from "@/lib/countdown";
import { Hourglass } from "./art";

type Props = { month: number; day: number };

const pad = (n: number) => String(n).padStart(2, "0");

// Horloge partagée : une seule minuterie pour tous les composants abonnés.
const listeners = new Set<() => void>();
let timer: number | undefined;
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (timer === undefined) timer = window.setInterval(() => listeners.forEach((l) => l()), 1000);
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}
const nowSecond = () => Math.floor(Date.now() / 1000);
const serverSecond = () => null;

/** Le temps n'est calculé que dans le navigateur : la page reste statique et toujours juste. */
function useCountdown({ month, day }: Props) {
  const sec = useSyncExternalStore<number | null>(subscribe, nowSecond, serverSecond);
  return sec == null ? null : computeCountdown(sec * 1000, { month, day });
}

export function Countdown(props: Props) {
  const s = useCountdown(props);

  if (s?.isToday) {
    return (
      <div className="flex flex-col items-start gap-4" aria-live="polite">
        <p className="font-display text-[clamp(4rem,17vw,13rem)] font-black uppercase leading-[0.82] tracking-tight -skew-x-6 text-os">
          C&apos;est
          <br />
          <span className="text-azur">aujourd&apos;hui</span>
        </p>
        <p className="font-serif text-2xl italic text-givre">Le sablier s&apos;est retourné. Merci d&apos;être là.</p>
      </div>
    );
  }

  const units = [
    { v: s?.hours, label: "heures" },
    { v: s?.minutes, label: "minutes" },
    { v: s?.seconds, label: "secondes" },
  ];

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <div className="flex items-end gap-3 sm:gap-5">
        <span
          className="tabular font-display font-black leading-[0.78] tracking-tighter -skew-x-6 text-os text-[clamp(8rem,44vw,22rem)] transition-opacity duration-300"
          style={{ opacity: s ? 1 : 0.15 }}
          aria-hidden={!s}
        >
          {s ? s.days : "00"}
        </span>
        <span className="mb-[0.6em] font-display text-[clamp(1.4rem,4.5vw,3rem)] font-extrabold uppercase leading-none tracking-[0.12em] text-azur [writing-mode:vertical-rl] rotate-180">
          {s?.days === 1 ? "jour" : "jours"}
        </span>
      </div>

      <div className="flex gap-2 sm:gap-3" role="timer" aria-label={s ? `${s.days} jours, ${s.hours} heures et ${s.minutes} minutes avant l'anniversaire` : "Compte à rebours"}>
        {units.map((u) => (
          <div key={u.label} className="cut cut-sm min-w-[5.2rem] bg-nuit px-3 py-2 sm:min-w-[7rem] sm:px-5 sm:py-3">
            <div className="tabular font-display text-4xl font-bold leading-none text-os sm:text-6xl">{u.v == null ? "--" : pad(u.v)}</div>
            <div className="mt-1 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-givre/70">{u.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LiveHourglass(props: Props & { className?: string }) {
  const s = useCountdown(props);
  return <Hourglass ratio={s?.elapsedRatio ?? 0} className={props.className} id="hero-hg" />;
}
