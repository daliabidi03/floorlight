import { Link } from "react-router";

import { QuoteSourceMark } from "@/features/markets/components/QuoteSourceMark";
import { useInstrumentCatalogue } from "@/features/markets/hooks/useInstrumentCatalogue";
import { useLiveQuotes } from "@/features/markets/hooks/useLiveQuotes";
import { useMarketFeedStatus } from "@/features/markets/hooks/useMarketFeedStatus";
import { ASSET_CLASS_LABELS } from "@/features/markets/utils/labels";
import { formatPercent } from "@/shared/i18n/format";
import { toProblem } from "@/shared/lib/api/problem";
import { classNames } from "@/shared/lib/class-names";
import { trendOf } from "@/shared/lib/trend";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TrendIcon } from "@/shared/ui/TrendIcon";

import { HEATMAP_CLASS_ORDER, heatFill, strongestMoves } from "../utils/heatmap";

/**
 * La carte de chaleur des marchés (EXT-42) : les instruments vedettes du catalogue, par classe
 * d'actifs, teintés selon leur variation du jour, en direct. Le sens se lit aussi à la flèche et au
 * signe ; chaque tuile mène à la fiche de l'instrument.
 */
export function MarketHeatmapWidget({
  title,
  strongestPerClass,
}: {
  title: string;
  /** Au Poste de commande (EXT-202) : seulement les plus fortes variations de chaque classe. */
  strongestPerClass?: number;
}) {
  const catalogue = useInstrumentCatalogue();
  const featured = catalogue.instruments.filter((instrument) => instrument.isFeatured);
  const { quotes, isLoading } = useLiveQuotes(featured.map((instrument) => instrument.symbol));
  const platformSource = useMarketFeedStatus().status?.source;
  const groups = HEATMAP_CLASS_ORDER.map((assetClass) => {
    const tiles = featured
      .filter((instrument) => instrument.assetClass === assetClass)
      .flatMap((instrument) => {
        const live = quotes[instrument.symbol];
        return live === undefined ? [] : [{ instrument, live }];
      });
    return {
      assetClass,
      tiles:
        strongestPerClass === undefined
          ? tiles
          : strongestMoves(tiles, (tile) => Number(tile.live.quote.changeRatio), strongestPerClass),
    };
  }).filter((group) => group.tiles.length > 0);
  return (
    <Card
      title={title}
      description={
        strongestPerClass === undefined
          ? "Les instruments vedettes, teintés selon leur variation du jour : plus la teinte est franche, plus le mouvement est fort (0,25 %, 1 %, 2 %)."
          : `Les ${String(strongestPerClass)} plus fortes variations du jour de chaque classe, parmi les instruments vedettes ; tous sont sur Marchés.`
      }
      actions={
        <Link to="/markets" className="text-sm font-medium text-accent-text underline">
          Tous les marchés
        </Link>
      }
    >
      {catalogue.error !== null && (
        <ErrorState message={toProblem(catalogue.error).detail} onRetry={catalogue.retry} />
      )}
      {catalogue.error === null && (catalogue.isLoading || isLoading) && (
        <Skeleton className="h-64 w-full" />
      )}
      {!catalogue.isLoading && !isLoading && catalogue.error === null && groups.length === 0 && (
        <EmptyState
          title="Aucune cotation pour l'instant"
          description="La carte se remplit avec les premières cotations du moteur de marché."
        />
      )}
      {groups.length > 0 && (
        // Au Poste de commande, les classes se rangent côte à côte quand la case est large : trois
        // tuiles par classe ne laissent plus deux tiers de la carte vides (EXT-202)
        <div className="@container">
          <div
            className={
              strongestPerClass === undefined
                ? "flex flex-col gap-4"
                : "grid gap-4 @2xl:grid-cols-3 @5xl:grid-cols-5"
            }
          >
            {groups.map((group) => (
              <section
                key={group.assetClass}
                aria-label={ASSET_CLASS_LABELS[group.assetClass].plural}
              >
                <h3 className="mb-2 text-sm text-text-muted">
                  {ASSET_CLASS_LABELS[group.assetClass].plural}
                </h3>
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-1.5">
                  {group.tiles.map(({ instrument, live }) => {
                    const ratio = Number(live.quote.changeRatio);
                    return (
                      <li key={instrument.symbol}>
                        <Link
                          to={`/markets/${instrument.symbol}`}
                          className={classNames(
                            "flex h-full flex-col gap-0.5 rounded-md px-2.5 py-2 text-sm text-text hover:outline hover:outline-1 hover:outline-border focus-visible:outline-2 focus-visible:outline-accent",
                            heatFill(ratio),
                          )}
                        >
                          <span className="flex items-center justify-between gap-1">
                            <span className="truncate font-numeric font-medium">
                              {instrument.symbol}
                            </span>
                            <QuoteSourceMark
                              source={live.quote.source}
                              provider={instrument.quoteProvider}
                              platformSource={platformSource}
                              isCompact
                            />
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-numeric">
                            <TrendIcon trend={trendOf(ratio)} size={12} />
                            {formatPercent(ratio, 2)}
                          </span>
                          <span className="sr-only">{instrument.name}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
