import { classNames } from "@/shared/lib/class-names";

export interface Bar {
  key: string;
  label: string;
  value: number;
  /** Valeur écrite au bout de la barre (« 64 exécutions »). */
  valueText: string;
}

/**
 * Barres horizontales d'une seule teinte (docs/02 §6 : comparaison, distribution) : une liste dont
 * chaque valeur est écrite dans sa propre colonne, lisible sans survol ni couleur et sans jamais
 * déborder. Les barres partent de 0 ; l'ordre est celui donné (trié, ou celui des tranches).
 */
export function HorizontalBars({
  label,
  bars,
  isStacked = false,
}: {
  label: string;
  bars: Bar[];
  /**
   * Dans une colonne étroite (EXT-236-R2) : le libellé et la valeur sur une ligne, la barre sur
   * toute la largeur dessous, au lieu d'un libellé coupé sur trois lignes à côté de sa barre.
   */
  isStacked?: boolean;
}) {
  const maximum = Math.max(0, ...bars.map((bar) => bar.value));
  return (
    <ol aria-label={label} className={classNames("flex flex-col", isStacked ? "gap-2.5" : "gap-2")}>
      {bars.map((bar) => {
        const fill = (
          <span aria-hidden="true" className={classNames("min-w-0", isStacked ? "h-1.5" : "h-3")}>
            {bar.value > 0 && (
              <span
                className={classNames(
                  "block rounded-r bg-chart-5",
                  isStacked ? "h-1.5 rounded-l" : "h-3",
                )}
                style={{ width: `${String((bar.value / maximum) * 100)}%` }}
              />
            )}
          </span>
        );
        const value = (
          <span className="whitespace-nowrap text-right font-numeric text-text-muted">
            {bar.valueText}
          </span>
        );
        return isStacked ? (
          <li key={bar.key} className="flex flex-col gap-1 text-sm">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-text first-letter:uppercase">{bar.label}</span>
              {value}
            </span>
            {fill}
          </li>
        ) : (
          <li
            key={bar.key}
            className="grid grid-cols-[minmax(6rem,35%)_1fr_auto] items-center gap-3 text-sm"
          >
            <span className="text-text [overflow-wrap:anywhere]">{bar.label}</span>
            {fill}
            {value}
          </li>
        );
      })}
    </ol>
  );
}
