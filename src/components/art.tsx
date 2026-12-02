/** Illustrations memento mori dessinées pour le projet (SVG, une seule couleur courante). */

type HourglassProps = { ratio?: number; className?: string; id?: string };

/**
 * Sablier : le sable du haut se vide à mesure que l'année passe.
 * `ratio` = part de l'année écoulée depuis le dernier anniversaire (0 → 1).
 */
export function Hourglass({ ratio = 0.5, className, id = "hg" }: HourglassProps) {
  const r = Math.min(1, Math.max(0, ratio));
  return (
    <svg
      viewBox="0 0 200 320"
      className={className}
      role="img"
      aria-label={`Sablier : ${Math.round(r * 100)} % de l'année écoulée depuis le dernier anniversaire`}
    >
      <defs>
        <clipPath id={`${id}-top`}>
          <path d="M44 40 H156 C156 96 112 126 104 160 H96 C88 126 44 96 44 40 Z" />
        </clipPath>
        <clipPath id={`${id}-bottom`}>
          <path d="M96 160 H104 C112 194 156 224 156 280 H44 C44 224 88 194 96 160 Z" />
        </clipPath>
        <linearGradient id={`${id}-sand`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-azur)" />
          <stop offset="1" stopColor="var(--color-cobalt)" />
        </linearGradient>
      </defs>

      {/* Cadre */}
      <rect x="24" y="18" width="152" height="14" rx="3" fill="currentColor" opacity="0.9" />
      <rect x="24" y="288" width="152" height="14" rx="3" fill="currentColor" opacity="0.9" />
      <rect x="30" y="32" width="6" height="256" fill="currentColor" opacity="0.35" />
      <rect x="164" y="32" width="6" height="256" fill="currentColor" opacity="0.35" />

      {/* Verre */}
      <path
        d="M44 40 H156 C156 96 112 126 104 160 C112 194 156 224 156 280 H44 C44 224 88 194 96 160 C88 126 44 96 44 40 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        opacity="0.7"
      />

      {/* Sable du haut : sa hauteur diminue avec le temps */}
      <g clipPath={`url(#${id}-top)`}>
        <rect
          x="40"
          width="120"
          fill={`url(#${id}-sand)`}
          y={40 + 120 * r}
          height={120 * (1 - r)}
        />
      </g>
      {/* Filet qui tombe */}
      <rect x="99" y="160" width="2" height="118" fill="var(--color-azur)" opacity={r < 1 ? 0.8 : 0} className="hg-stream" />
      {/* Sable du bas : il monte */}
      <g clipPath={`url(#${id}-bottom)`}>
        <rect
          x="40"
          width="120"
          fill={`url(#${id}-sand)`}
          y={280 - 120 * r}
          height={120 * r}
        />
      </g>
    </svg>
  );
}

/** Crâne géométrique très épuré, utilisé une seule fois en filigrane. */
export function Skull({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 280" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M120 8 C58 8 16 52 16 112 C16 146 30 170 52 186 L52 222 L84 222 L84 248 L104 248 L104 222 L136 222 L136 248 L156 248 L156 222 L188 222 L188 186 C210 170 224 146 224 112 C224 52 182 8 120 8 Z
           M58 120 L104 104 L104 150 L66 150 Z
           M182 120 L136 104 L136 150 L174 150 Z
           M120 160 L134 192 L106 192 Z"
      />
      <path fill="currentColor" d="M64 258 H176 V272 H64 Z" opacity="0.6" />
    </svg>
  );
}
