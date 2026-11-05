const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Un livre ouvert dont la page de droite est un graphique en bougies. */
export function LearnIllustration() {
  return (
    <svg viewBox="0 0 120 96" aria-hidden="true" className="h-32 w-auto self-start text-text">
      <path
        {...STROKE}
        d="M60 20c-12-8-30-10-48-8v68c18-2 36 0 48 8 12-8 30-10 48-8V12c-18-2-36 0-48 8Z"
      />
      <path {...STROKE} d="M60 20v68" />
      <path {...STROKE} d="M22 32h26M22 44h26M22 56h18" opacity=".5" />
      <path d="M72 44h6v18h-6zM84 36h6v20h-6zM96 28h6v22h-6z" fill="var(--ray-equity)" />
      <path d="M75 38v30M87 30v32M99 22v34" stroke="var(--ray-equity)" strokeWidth="1.5" />
    </svg>
  );
}

/** Un ticket d'ordre, découpé en pointillés, et son feu du contrôle du risque. */
export function PracticeIllustration() {
  return (
    <svg viewBox="0 0 120 96" aria-hidden="true" className="h-32 w-auto self-start text-text">
      <path {...STROKE} d="M28 8h64v76l-8-5-8 5-8-5-8 5-8-5-8 5-8-5-8 5Z" />
      <path {...STROKE} d="M38 24h44M38 36h44" opacity=".5" />
      <path {...STROKE} strokeDasharray="3 4" d="M38 50h44" />
      <circle cx="46" cy="64" r="5" fill="var(--gold)" />
      <path {...STROKE} d="M58 64h24" />
    </svg>
  );
}

/** Une courbe en cloche dont la queue gauche, grisée, est la perte qu'on accepte de mesurer. */
export function MeasureIllustration() {
  return (
    <svg viewBox="0 0 120 96" aria-hidden="true" className="h-32 w-auto self-start text-text">
      <path d="M8 80c8 0 14-1 19-6 3-3 5-7 7-12v18Z" fill="var(--ray-forex)" opacity=".7" />
      <path {...STROKE} d="M8 80c16 0 24-8 32-30s12-34 20-34 12 12 20 34 16 30 32 30" />
      <path {...STROKE} d="M4 80h112" opacity=".5" />
      <path {...STROKE} strokeDasharray="3 4" d="M34 80V52" />
    </svg>
  );
}
