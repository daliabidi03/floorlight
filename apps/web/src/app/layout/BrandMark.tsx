/** Logo de Floorlight : une courbe qui s'allume au-dessus du plancher de la salle de marché. */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="7" fill="var(--surface-2)" />
      <path d="M6 23h20" stroke="var(--border)" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M7 19l5-6 4 3 5-7 4 4"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
