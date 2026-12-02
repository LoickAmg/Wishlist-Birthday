/**
 * Calculs du compte à rebours, partagés serveur / client.
 * Le fuseau du Bénin (Africa/Porto-Novo) est UTC+1 toute l'année, sans heure d'été :
 * on travaille donc avec un décalage fixe, ce qui évite toute dépendance au fuseau du visiteur.
 */
export const BENIN_OFFSET_MIN = 60;

export type Birthday = { month: number; day: number; offsetMin?: number };

/** Instant UTC du début (00:00 heure locale) de l'anniversaire pour une année donnée. */
function birthdayAt(year: number, b: Birthday): number {
  const offset = b.offsetMin ?? BENIN_OFFSET_MIN;
  return Date.UTC(year, b.month - 1, b.day) - offset * 60_000;
}

export type CountdownState = {
  /** Le jour même (de 00:00 à 23:59 heure locale). */
  isToday: boolean;
  target: number;
  previous: number;
  remainingMs: number;
  /** Part de l'année écoulée depuis le dernier anniversaire (0 → 1) : niveau du sablier. */
  elapsedRatio: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  age?: number;
};

export function computeCountdown(now: number, b: Birthday): CountdownState {
  const offset = b.offsetMin ?? BENIN_OFFSET_MIN;
  const localYear = new Date(now + offset * 60_000).getUTCFullYear();
  const thisYear = birthdayAt(localYear, b);
  const isToday = now >= thisYear && now < thisYear + 86_400_000;

  let target = thisYear;
  if (now >= thisYear) target = birthdayAt(localYear + 1, b);
  const previous = target === thisYear ? birthdayAt(localYear - 1, b) : thisYear;

  const remainingMs = Math.max(0, target - now);
  const total = target - previous;
  const s = Math.floor(remainingMs / 1000);
  return {
    isToday,
    target,
    previous,
    remainingMs,
    elapsedRatio: Math.min(1, Math.max(0, (now - previous) / total)),
    days: Math.floor(s / 86_400),
    hours: Math.floor((s % 86_400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}
