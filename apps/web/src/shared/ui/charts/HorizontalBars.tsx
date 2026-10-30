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
export function HorizontalBars({ label, bars }: { label: string; bars: Bar[] }) {
  const maximum = Math.max(0, ...bars.map((bar) => bar.value));
  return (
    <ol aria-label={label} className="flex flex-col gap-2">
      {bars.map((bar) => (
        <li
          key={bar.key}
          className="grid grid-cols-[minmax(6rem,35%)_1fr_auto] items-center gap-3 text-sm"
        >
          <span className="text-text [overflow-wrap:anywhere]">{bar.label}</span>
          <span aria-hidden="true" className="h-3 min-w-0">
            {bar.value > 0 && (
              <span
                className="block h-3 rounded-r bg-chart-5"
                style={{ width: `${String((bar.value / maximum) * 100)}%` }}
              />
            )}
          </span>
          <span className="whitespace-nowrap text-right font-numeric text-text-muted">
            {bar.valueText}
          </span>
        </li>
      ))}
    </ol>
  );
}
