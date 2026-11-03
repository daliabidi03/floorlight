export interface DivergingBar {
  key: string;
  label: string;
  /** Valeur signée : vers la droite si positive, vers la gauche si négative. */
  value: number;
  /** Valeur écrite au bout de la ligne, avec son signe (« +0,12 pt »). */
  valueText: string;
}

/**
 * Barres divergentes autour de zéro (docs/02 §6 : contributions XAI). Une barre qui pousse vers le
 * haut part à droite, en couleur de gain ; vers le bas, à gauche, en couleur de perte. La couleur
 * n'est jamais le seul signal : le sens se lit aussi au côté de la barre, à la flèche et au signe
 * de la valeur écrite. L'échelle est la même des deux côtés : la plus grande valeur absolue.
 */
export function DivergingBars({ label, bars }: { label: string; bars: DivergingBar[] }) {
  const maximum = Math.max(0, ...bars.map((bar) => Math.abs(bar.value)));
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
              className="flex h-3 min-w-0 justify-end border-r border-border"
            >
              {isDown && (
                <span
                  className="block h-3 rounded-l bg-loss"
                  style={{ width: `${String(width)}%` }}
                />
              )}
            </span>
            <span aria-hidden="true" className="flex h-3 min-w-0">
              {isUp && (
                <span
                  className="block h-3 rounded-r bg-gain"
                  style={{ width: `${String(width)}%` }}
                />
              )}
            </span>
            <span
              className={
                isUp
                  ? "pl-3 text-right font-numeric whitespace-nowrap text-gain-text"
                  : isDown
                    ? "pl-3 text-right font-numeric whitespace-nowrap text-loss-text"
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
