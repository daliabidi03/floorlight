import { classNames } from "@/shared/lib/class-names";

/**
 * Silhouettes de bougies (hauts et bas du corps, mèches), en unités du dessin de 0 à 100 : un motif
 * fixe et gris, sans chiffre ni axe, qui annonce la forme d'un graphique de prix. Ce ne sont pas des
 * données : rien n'est lu dedans (aria-hidden, le conteneur porte aria-busy).
 */
const CANDLES = [
  [58, 66, 52, 70],
  [55, 62, 50, 68],
  [48, 57, 44, 61],
  [50, 59, 46, 64],
  [42, 52, 38, 56],
  [45, 49, 40, 54],
  [38, 47, 33, 51],
  [41, 50, 36, 55],
  [36, 44, 30, 47],
  [30, 39, 26, 43],
  [33, 41, 28, 46],
  [27, 35, 22, 38],
  [31, 37, 25, 42],
  [24, 33, 20, 36],
  [26, 32, 21, 37],
  [20, 29, 16, 33],
  [23, 30, 18, 34],
  [18, 26, 13, 30],
  [21, 27, 17, 31],
  [15, 24, 11, 28],
] as const;
const STEP = 100 / CANDLES.length;
const BODY_WIDTH = STEP * 0.5;

/** Squelette d'un graphique de prix : des bougies grises, balayées du même reflet que les autres. */
export function CandleSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={classNames(
        "relative max-w-full overflow-hidden rounded-field bg-surface-1",
        className ?? "h-72 w-full",
      )}
    >
      <svg
        viewBox="0 0 100 80"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        {CANDLES.map(([top, bottom, high, low], index) => {
          const center = index * STEP + STEP / 2;
          return (
            <g key={center} className="fill-surface-2 stroke-surface-2">
              <line x1={center} x2={center} y1={high} y2={low} strokeWidth={0.4} />
              <rect x={center - BODY_WIDTH / 2} y={top} width={BODY_WIDTH} height={bottom - top} />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 animate-shimmer motion-reduce:animate-none" />
    </div>
  );
}
