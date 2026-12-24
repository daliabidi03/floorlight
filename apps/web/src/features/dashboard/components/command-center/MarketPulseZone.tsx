import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import type { PulseResponse } from "@/shared/lib/api/generated/core-api";
import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime, formatNumber, formatRate } from "@/shared/i18n/format";
import type { MarketRegion } from "@/shared/lib/market-clock";
import { DataBadge } from "@/shared/ui/DataBadge";
import { MarketClock, type RegionChange } from "@/shared/ui/MarketClock";

import { isRealDelayed, natureKindsOf } from "../../utils/market-nature";
import { regimeSentence } from "../../utils/regime-text";
import { BreadthBar } from "./BreadthBar";
import { IndexTile } from "./IndexTile";
import { RegimeBadge } from "./RegimeBadge";
import { ZoneHeading } from "./ZoneHeading";

/** L'indice qui donne la variation du jour d'une région sur l'Horloge des places. */
const REGION_INDICES: Partial<Record<MarketRegion, string>> = {
  AMERICAS: "SPX",
  EUROPE: "SX5E",
  AFRICA_MIDDLE_EAST: "TUNINDEX",
};

const PLACE_STATES: Record<string, string> = {
  OPEN: "séance",
  PRE_OPEN: "pré-ouverture",
  CLOSED: "clos",
};

function placeStateOf(symbol: string, markets: MarketResponse[]): string | null {
  const place = markets.find((market) => market.referenceSymbol === symbol);
  if (place === undefined) {
    return null;
  }
  return PLACE_STATES[place.sessionState] ?? null;
}

/**
 * D'où viennent les indices, dit d'après eux (règle d'or 19) : les fournisseurs des cours différés,
 * puis ceux qui sont simulés.
 */
function provenanceOf(pulse: PulseResponse, measuredAt: string): string {
  const parts = [`Mesures du ${formatDateTime(measuredAt)}`];
  // Hors du réel différé, tout le pouls porte sur des cours simulés : aucun fournisseur cité
  if (!isRealDelayed(pulse.marketMode)) {
    parts.push(
      pulse.marketMode === "HISTORICAL_REPLAY"
        ? "cours rejoués (rejeu historique)"
        : "cours simulés (mode Simulé)",
    );
    return parts.join(" · ");
  }
  const providers = [
    ...new Set(
      pulse.indices
        .map((index) => index.item.providerName)
        .filter((name): name is string => name !== null),
    ),
  ];
  const simulated = pulse.indices
    .filter((index) => index.item.provider === null)
    .map((index) => index.item.name);
  if (providers.length > 0) {
    parts.push(`cours différés de ${providers.join(", ")}`);
  }
  if (simulated.length > 0) {
    parts.push(`${simulated.join(", ")} ${simulated.length > 1 ? "simulés" : "simulé"}`);
  }
  return parts.join(" · ");
}

/**
 * Zone A, le Pouls des marchés (EXT-243, B.2) : le régime calculé, quatre indices, l'Horloge des
 * places, la largeur du marché, la volatilité du S&P 500 et les instruments suivis. Chaque mesure
 * dit sa nature (« Calculé », « Simulé ») et sa date.
 */
export function MarketPulseZone({
  pulse,
  now,
  timeZone,
  className,
}: {
  pulse: PulseResponse;
  now: Date;
  timeZone: string;
  className: string;
}) {
  const { markets } = useMarketStatuses();
  const changes: Partial<Record<MarketRegion, RegionChange>> = {};
  for (const [region, symbol] of Object.entries(REGION_INDICES) as [MarketRegion, string][]) {
    const index = pulse.indices.find((found) => found.item.symbol === symbol);
    if (index?.item.changeRatio !== null && index?.item.changeRatio !== undefined) {
      changes[region] = {
        ratio: index.item.changeRatio,
        isSimulated: index.item.provider === null,
      };
    }
  }
  return (
    <section
      aria-labelledby="zone-pulse"
      data-primary=""
      className={`flex min-w-0 flex-col gap-2.5 rounded-card border border-border bg-surface-1 px-5 pt-4 pb-3 ${className}`}
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <ZoneHeading id="zone-pulse" title="Pouls des marchés" />
          {pulse.regime !== null && (
            <>
              <RegimeBadge regime={pulse.regime} />
              <DataBadge kind="computed" />
            </>
          )}
          {natureKindsOf(pulse.marketMode, false).map((kind) => (
            <DataBadge key={kind} kind={kind} />
          ))}
        </div>
        {pulse.regime !== null && (
          <p className="text-sm text-text-muted">{regimeSentence(pulse.regime)}</p>
        )}
      </div>
      <figure className="m-0 flex flex-col gap-1">
        <div className="@container overflow-hidden rounded-field border border-border">
          <div className="grid grid-cols-2 gap-px bg-border @[32rem]:grid-cols-4">
            {pulse.indices.map((index) => (
              <IndexTile
                key={index.item.symbol}
                index={index}
                placeState={placeStateOf(index.item.symbol, markets)}
              />
            ))}
          </div>
        </div>
        {pulse.measuredAt !== null && (
          <figcaption className="text-xs text-text-muted">
            {provenanceOf(pulse, pulse.measuredAt)}
          </figcaption>
        )}
      </figure>
      <MarketClock
        markets={markets}
        now={now}
        timeZone={timeZone}
        changes={changes}
        isCollapsible
      />
      <div className="grid grid-cols-1 items-end gap-x-6 gap-y-2 sm:grid-cols-[minmax(12rem,1fr)_auto]">
        <BreadthBar breadth={pulse.breadth} />
        <p className="flex flex-wrap gap-x-4 text-xs text-text-muted">
          <span>
            Volatilité S&amp;P 500{" "}
            <span className="font-numeric text-sm text-text">
              {pulse.benchmarkVolatility === null
                ? "—"
                : formatRate(pulse.benchmarkVolatility.value, 1)}
            </span>{" "}
            sur 20 séances
            {pulse.benchmarkVolatility?.hasSyntheticHistory === true && (
              <span className="ml-1.5 inline-flex align-middle">
                <DataBadge kind="synthetic" />
              </span>
            )}
          </span>
          <span>
            <span className="font-numeric text-sm text-text">
              {formatNumber(pulse.instrumentsFollowed, 0)}
            </span>{" "}
            instruments suivis
          </span>
        </p>
      </div>
    </section>
  );
}
