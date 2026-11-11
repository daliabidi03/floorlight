import type {
  OverviewItemResponse,
  OverviewPeriod,
  PublicPlaceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { trendOf } from "@/shared/lib/trend";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { CandleSkeleton } from "@/shared/ui/CandleSkeleton";
import { LineChart } from "@/shared/ui/charts/LineChart";
import { ErrorState } from "@/shared/ui/ErrorState";
import { SourceHint } from "@/shared/ui/SourceHint";

import { useElementHeight } from "@/shared/lib/use-element-height";
import { InstrumentLogo } from "@/features/markets/components/InstrumentLogo";

import { useOverviewSeries } from "../hooks/useMarketOverview";
import {
  axisLabelOf,
  formatOverviewValue,
  periodPhrase,
  pointLabelOf,
  rateChangeText,
  unitOf,
} from "../utils/overview";
import { itemProvenance } from "../utils/provenance";
import { OverviewBadge } from "./OverviewBadge";

const MIN_CHART_HEIGHT = 280;

/**
 * Le grand graphique du résumé : la courbe remplie de l'indice ou du taux choisi sur la période,
 * sa dernière valeur et sa variation, la ligne pointillée de son départ. Les chiffres viennent de
 * l'API ; la courbe se lit au clavier et au survol.
 */
export function SummaryChart({
  item,
  period,
  places,
}: {
  item: OverviewItemResponse;
  period: OverviewPeriod;
  places: PublicPlaceResponse[];
}) {
  const { series, isLoading, error, retry } = useOverviewSeries(item.symbol, period);
  // La courbe remplit la hauteur de la carte, fixe : un en-tête plus haut d'une ligne ne pousse rien
  const [plotRef, plotHeight] = useElementHeight<HTMLDivElement>(MIN_CHART_HEIGHT);
  const shown = series ?? item;
  const trend = trendOf(shown.change ?? 0);
  return (
    <section
      aria-labelledby="summary-chart-title"
      className="flex min-h-[520px] min-w-0 flex-col gap-4 rounded-card surface-glass border p-5"
    >
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <InstrumentLogo
            logoUrl={item.logoUrl}
            name={shown.name}
            symbol={shown.symbol}
            size="header"
          />
          <h3
            id="summary-chart-title"
            className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-lg"
          >
            {shown.name}
            {shown.symbol !== shown.name && (
              <span className="rounded-field border border-border px-1.5 py-0.5 font-numeric text-xs font-normal text-text-muted">
                {shown.symbol}
              </span>
            )}
          </h3>
          <div className="w-full sm:w-auto">
            <OverviewBadge item={shown} isCompact={false} />
          </div>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <SourceHint
            provenance={itemProvenance(shown, places)}
            label={shown.name}
            className="font-display text-[clamp(2rem,4vw,3.25rem)] leading-none font-light tracking-tight lining-nums tabular-nums"
          >
            {formatOverviewValue(shown)}
          </SourceHint>
          {unitOf(shown) !== "" && (
            <span className="font-numeric text-xs text-text-muted">{unitOf(shown)}</span>
          )}
          <ChangeValue
            ratio={shown.changeRatio}
            text={rateChangeText(shown)}
            direction={shown.change ?? 0}
            isNeutral={shown.kind === "RATE"}
            className="text-base"
          />
          <span className="text-xs text-text-muted">{periodPhrase(period)}</span>
        </p>
      </header>
      <div ref={plotRef} className="relative min-h-[280px] flex-1">
        <div className="absolute inset-0">
          {error !== null && series === null ? (
            <ErrorState message="La courbe n'a pas pu être lue." onRetry={retry} />
          ) : isLoading && series === null ? (
            <CandleSkeleton className="h-full" />
          ) : (
            <LineChart
              label={`${shown.name}, ${periodPhrase(period)}`}
              dates={(series?.points ?? []).map((point) => point.at)}
              series={[
                {
                  key: shown.symbol,
                  label: shown.name,
                  values: (series?.points ?? []).map((point) => point.value),
                },
              ]}
              formatValue={(value) =>
                shown.kind === "RATE"
                  ? formatOverviewValue({ ...shown, lastValue: value })
                  : `${formatOverviewValue({ ...shown, lastValue: value })} ${shown.unit}`
              }
              formatAxisValue={(value) => formatOverviewValue({ ...shown, lastValue: value })}
              formatAxisDate={axisLabelOf(period)}
              formatDate={pointLabelOf(period)}
              height={Math.max(MIN_CHART_HEIGHT, plotHeight)}
              area={{
                trend,
                ...(shown.startValue === null ? {} : { reference: shown.startValue }),
              }}
              keyboardHint="Flèches gauche et droite pour lire chaque point de la courbe ; Début et Fin pour aller au premier ou au dernier."
            />
          )}
        </div>
      </div>
      {shown.sources.length > 0 && (
        <p className="text-xs text-text-muted">
          Source : {shown.sources.map((source) => source.name).join(", ")}
          {shown.isShorterThanPeriod ? " · historique plus court que la période" : ""}
        </p>
      )}
    </section>
  );
}
