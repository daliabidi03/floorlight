const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 600;
const FOCUS = { x: 500, y: 408 };
/** Au-delà du cadre : le rayon va jusqu'au bord de l'écran, quelle que soit sa largeur. */
const RAY_END_X = 1120;
const ENTRY = { x: -60, y: -40 };

/** Les quatre rayons, de la sphère au bord droit : un par classe d'actifs négociable. */
const RAY_ENDS = [
  { token: "--ray-equity", y: 42 },
  { token: "--ray-bond", y: 174 },
  { token: "--ray-commodity", y: 306 },
  { token: "--ray-forex", y: 438 },
] as const;

/**
 * Le faisceau de la direction « Verre et lumière » : la lumière du marché entre à gauche, traverse
 * la planète, et ressort en quatre couleurs, une par classe d'actifs. Décoratif : les chiffres sont
 * écrits à l'extrémité de chaque rayon.
 */
export function SpectrumBeam() {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(VIEW_HEIGHT)}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 -z-20 hidden size-full overflow-visible lg:block"
    >
      <defs>
        <linearGradient id="beam-in" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--beam)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--beam)" stopOpacity="0.85" />
        </linearGradient>
        {RAY_ENDS.map((ray) => (
          <linearGradient key={ray.token} id={`ray${ray.token}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor={`var(${ray.token})`} stopOpacity="1" />
            <stop offset="1" stopColor={`var(${ray.token})`} stopOpacity="0.5" />
          </linearGradient>
        ))}
      </defs>
      <g style={{ filter: "blur(10px)" }}>
        <line
          x1={ENTRY.x}
          y1={ENTRY.y}
          x2={FOCUS.x}
          y2={FOCUS.y}
          stroke="url(#beam-in)"
          strokeWidth={9}
          vectorEffect="non-scaling-stroke"
        />
        {RAY_ENDS.map((ray) => (
          <line
            key={ray.token}
            className="ray"
            x1={FOCUS.x}
            y1={FOCUS.y}
            x2={RAY_END_X}
            y2={ray.y}
            stroke={`url(#ray${ray.token})`}
            strokeWidth={18}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      <g>
        <line
          x1={ENTRY.x}
          y1={ENTRY.y}
          x2={FOCUS.x}
          y2={FOCUS.y}
          stroke="url(#beam-in)"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
        {RAY_ENDS.map((ray) => (
          <line
            key={ray.token}
            x1={FOCUS.x}
            y1={FOCUS.y}
            x2={RAY_END_X}
            y2={ray.y}
            stroke={`url(#ray${ray.token})`}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}
