/** Le F posé sur le plancher, dalle par dalle ; la dernière dalle, au fond, est la lumière. */
const FLOOR_TILES =
  "M5.65 60.30L23.34 60.30L26.45 44.56L11.72 44.56ZM12.59 42.31L26.90 42.31L29.00 31.66L16.69 31.66ZM17.30 30.09L29.32 30.09L30.84 22.40L20.26 22.40ZM20.71 21.24L31.07 21.24L32.22 15.43L22.95 15.43ZM23.29 14.53L32.39 14.53L33.29 10.00L25.04 10.00ZM33.41 14.53L42.51 14.53L42.46 10.00L34.21 10.00ZM30.65 30.09L42.67 30.09L42.59 22.40L32.01 22.40Z";
const LIT_TILE = "M43.52 14.53L52.62 14.53L51.62 10.00L43.37 10.00Z";

/**
 * Le symbole de Floorlight (ADR-033 D6) : un F en dalles sur le plancher de la salle de marché,
 * vu en perspective. Une dalle s'allume au fond : la lumière sur la salle.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="shrink-0 text-text"
    >
      <path d={FLOOR_TILES} fill="currentColor" />
      <path d={LIT_TILE} fill="var(--gold)" />
    </svg>
  );
}
