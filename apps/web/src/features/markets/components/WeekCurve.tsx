import { formatPercent } from "@/shared/i18n/format";
import { trendOf } from "@/shared/lib/trend";
import { Sparkline } from "@/shared/ui/charts/Sparkline";

import { useWeekCurve } from "../hooks/useWeekCurve";

/**
 * Mini-courbe de la semaine (EXT-68) : verte si la semaine monte, rouge si elle baisse. Les
 * lecteurs d'écran entendent sa variation. Sa place est réservée pendant le chargement ; sans
 * courbe (trop peu de points, erreur), la place reste vide plutôt qu'une forme inventée.
 */
export function WeekCurve({
  symbol,
  width = 96,
  height = 32,
}: {
  symbol: string;
  width?: number;
  height?: number;
}) {
  const curve = useWeekCurve(symbol);
  const hasCurve = !curve.isLoading && curve.values.length >= 2;
  return (
    <span className="block shrink-0" style={{ width, height }}>
      {hasCurve && (
        <>
          <Sparkline
            values={curve.values}
            trend={trendOf(curve.changeRatio ?? 0)}
            width={width}
            height={height}
          />
          {curve.changeRatio !== null && (
            <span className="sr-only">Sur 7 jours : {formatPercent(curve.changeRatio, 2)}</span>
          )}
        </>
      )}
    </span>
  );
}
