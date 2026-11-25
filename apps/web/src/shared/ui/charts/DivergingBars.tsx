export interface DivergingBar {
  key: string;
  label: string;
  /** Valeur signée : vers la droite si positive, vers la gauche si négative. */
  value: number;
  /** Valeur écrite au bout de la ligne, avec son signe (« +0,12 pt »). */
  valueText: string;
}

export type DivergingTone = "gainLoss" | "neutral";

const TONES = {
  gainLoss: {
    upBar: "bg-gain",
    downBar: "bg-loss",
    upText: "text-gain-text",
    downText: "text-loss-text",
  },
  // Deux teintes de la palette des séries (Okabe-Ito, lisible par les daltoniens) : un gris se
  // lisait « désactivé » à côté du bleu (critique de l'Agent IA, EXT-241 partie D)
  neutral: {
    upBar: "bg-[var(--chart-1)]",
    downBar: "bg-[var(--chart-2)]",
    upText: "text-text",
    downText: "text-text",
  },
} as const;

/**
 * Barres divergentes autour de zéro (docs/02 §6 : contributions XAI). Une barre qui pousse vers le
 * haut part à droite, en couleur de gain ; vers le bas, à gauche, en couleur de perte. La couleur
 * n'est jamais le seul signal : le sens se lit aussi au côté de la barre, à la flèche et au signe
 * de la valeur écrite. L'échelle est la même des deux côtés : la plus grande valeur absolue.
 */
export function DivergingBars({
  label,
  bars,
  tone = "gainLoss",
  scaleMaximum,
}: {
  label: string;
  bars: DivergingBar[];
  /** Neutre quand le signe n'est ni un gain ni une perte (une séance plus ou moins inhabituelle). */
  tone?: DivergingTone;
  /**
   * La valeur absolue qui remplit une moitié : deux listes posées l'une sous l'autre partagent ainsi
   * la même échelle (EXT-236-R2) ; absente, la plus grande valeur absolue de la liste.
   */
  scaleMaximum?: number;
}) {
  const colors = TONES[tone];
  const maximum = scaleMaximum ?? Math.max(0, ...bars.map((bar) => Math.abs(bar.value)));
  return (
    <ol aria-label={label} className="flex flex-col gap-2">
      {bars.map((bar) => {
        const width = maximum === 0 ? 0 : (Math.abs(bar.value) / maximum) * 100;
        const isUp = bar.value > 0;
        const isDown = bar.value < 0;
        return (
          <li
            key={bar.key}
            className="grid grid-cols-[1fr_1fr_auto] items-center gap-x-0 gap-y-1 text-sm sm:grid-cols-[minmax(6rem,35%)_1fr_1fr_auto]"
          >
            {/* Sur un petit écran, le libellé passe au-dessus de sa barre : la barre garde sa place */}
            <span className="col-span-3 text-text [overflow-wrap:anywhere] sm:col-span-1 sm:pr-3">
              {bar.label}
            </span>
            <span
              aria-hidden="true"
              // L'axe zéro, d'un trait qui se voit : c'est le repère de toute la lecture
              className="flex h-3 min-w-0 justify-end border-r-2 border-text-muted"
            >
              {isDown && (
                <span
                  className={`block h-3 rounded-l ${colors.downBar}`}
                  style={{ width: `${String(width)}%` }}
                />
              )}
            </span>
            <span aria-hidden="true" className="flex h-3 min-w-0">
              {isUp && (
                <span
                  className={`block h-3 rounded-r ${colors.upBar}`}
                  style={{ width: `${String(width)}%` }}
                />
              )}
            </span>
            <span
              className={
                isUp
                  ? `pl-3 text-right font-numeric whitespace-nowrap ${colors.upText}`
                  : isDown
                    ? `pl-3 text-right font-numeric whitespace-nowrap ${colors.downText}`
                    : "pl-3 text-right font-numeric whitespace-nowrap text-text-muted"
              }
            >
              <span aria-hidden="true">{isUp ? "▲ " : isDown ? "▼ " : ""}</span>
              {bar.valueText}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
