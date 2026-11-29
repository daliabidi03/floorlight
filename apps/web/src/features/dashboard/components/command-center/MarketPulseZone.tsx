import { useMarketStatuses } from "@/features/markets/hooks/useMarketStatuses";
import type { PulseResponse } from "@/shared/lib/api/generated/core-api";
import type { MarketResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime, formatNumber, formatRate } from "@/shared/i18n/format";
import type { MarketRegion } from "@/shared/lib/market-clock";
import { DataBadge } from "@/shared/ui/DataBadge";
import { MarketClock, type RegionChange } from "@/shared/ui/MarketClock";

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
  return `${place.city ?? place.name} · ${PLACE_STATES[place.sessionState] ?? ""}`;
}

/**
 * D'où viennent les indices, dit d'après eux (règle d'or 19) : les fournisseurs des cours différés,
 * puis ceux qui sont simulés.
 */
function provenanceOf(pulse: PulseResponse, measuredAt: string): string {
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
  const parts = [`Mesures du ${formatDateTime(measuredAt)}`];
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
}: {
  pulse: PulseResponse;
  now: Date;
  timeZone: string;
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
      className="flex min-w-0 flex-col gap-3.5 rounded-card border border-border bg-surface-1 px-5 py-4 lg:col-span-8"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <ZoneHeading id="zone-pulse" title="Pouls des marchés" />
        {pulse.regime !== null && (
          <>
            <RegimeBadge regime={pulse.regime} />
            <DataBadge kind="computed" />
            <p className="min-w-0 text-sm text-text-muted">{regimeSentence(pulse.regime)}</p>
          </>
        )}
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-field border border-border bg-border md:grid-cols-4">
        {pulse.indices.map((index) => (
          <IndexTile
            key={index.item.symbol}
            index={index}
            placeState={placeStateOf(index.item.symbol, markets)}
          />
        ))}
      </div>
      <MarketClock markets={markets} now={now} timeZone={timeZone} changes={changes} />
      <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <BreadthBar breadth={pulse.breadth} />
        <div className="text-xs text-text-muted">
          <p>Volatilité S&amp;P 500 · 20 séances</p>
          <p className="font-numeric text-base text-text">
            {pulse.benchmarkVolatility === null
              ? "—"
              : formatRate(pulse.benchmarkVolatility.value, 1)}
          </p>
        </div>
        <div className="text-xs text-text-muted">
          <p>Instruments suivis</p>
          <p className="font-numeric text-base text-text">
            {formatNumber(pulse.instrumentsFollowed, 0)}
          </p>
        </div>
      </div>
      {pulse.measuredAt !== null && (
        <p className="text-xs text-text-muted">{provenanceOf(pulse, pulse.measuredAt)}</p>
      )}
    </section>
  );
}
