import { Lock } from "lucide-react";
import { lazy, Suspense } from "react";
import { Link } from "react-router";

import type { PublicInstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { formatDateTime } from "@/shared/i18n/format";
import { ButtonLink } from "@/shared/ui/ButtonLink";
import { Card } from "@/shared/ui/Card";
import { ChangeValue } from "@/shared/ui/ChangeValue";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import type { usePublicInstrumentSheet } from "../hooks/usePublicInstrumentSheet";
import { chartTakeaway } from "../utils/chart-data";
import { formatPrice } from "../utils/price-format";
import { changeRatioOf, QUOTE_SOURCE_BADGES } from "../utils/public-quote";
import { SimulatedDemoCard } from "./SimulatedDemoCard";
import { SourcesLine } from "./SourcesLine";
import { priceUnitOf } from "../utils/price-unit";

const VISIBLE_DAYS = 130;
const PriceChart = lazy(async () => ({ default: (await import("./PriceChart")).PriceChart }));

interface PublicInstrumentOverviewProps {
  instrument: PublicInstrumentDetail;
  sheet: ReturnType<typeof usePublicInstrumentSheet>;
  timezone: string;
  loginPath: string;
}

/**
 * L'aperçu d'un instrument pour un visiteur (EXT-23) : son cours et son graphique s'ils sont
 * affichables, sinon la raison et la connexion.
 */
export function PublicInstrumentOverview({
  instrument,
  sheet,
  timezone,
  loginPath,
}: PublicInstrumentOverviewProps) {
  return (
    <div className="flex flex-col gap-6">
      {instrument.quote !== null && !instrument.isQuoteReserved ? (
        <Card title="Dernier cours">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <span className="font-numeric text-3xl text-text">
              {formatPrice(instrument.quote.price, instrument.tickSize)}{" "}
              <span className="text-base text-text-muted">{priceUnitOf(instrument)}</span>
            </span>
            <ChangeValue
              ratio={changeRatioOf(instrument.quote.price, instrument.quote.previousClose)}
              className="text-lg"
            />
            <DataBadge kind={QUOTE_SOURCE_BADGES[instrument.quote.source]} />
          </div>
          <p className="mt-2 text-sm text-text-muted">
            Depuis la clôture de la veille, au {formatDateTime(instrument.quote.quotedAt, timezone)}
            .
          </p>
        </Card>
      ) : instrument.isQuoteReserved ? (
        <Card title="Dernier cours">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex max-w-2xl items-start gap-3 text-text">
              <Lock size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent-text" />
              <span>
                Visible après connexion.{" "}
                <span className="text-text-muted">{instrument.reservedReason}</span>{" "}
                <Link
                  to="/sources#cours-reserves"
                  className="text-accent-text underline underline-offset-4"
                >
                  Pourquoi ?
                </Link>
              </span>
            </p>
            <ButtonLink to={loginPath} variant="secondary" className="shrink-0">
              Se connecter
            </ButtonLink>
          </div>
        </Card>
      ) : null}

      {instrument.isQuoteReserved && (
        <SimulatedDemoCard symbol={instrument.symbol} name={instrument.name} />
      )}

      {/* Une seule carte : le graphique remplace son squelette, sans la recréer */}
      {!instrument.isQuoteReserved &&
        (sheet.bars === null ? sheet.chartError === null : sheet.bars.length > 0) && (
          <Card title="Un an de séances" description="Clôture de chaque séance.">
            {sheet.bars === null ? (
              <div aria-busy="true">
                <Skeleton className="h-90 w-full" />
              </div>
            ) : (
              <>
                <Suspense
                  fallback={
                    <div aria-busy="true">
                      <Skeleton className="h-90 w-full" />
                    </div>
                  }
                >
                  <PriceChart
                    bars={sheet.bars}
                    chartType="line"
                    timeframe="D1"
                    tickSize={instrument.tickSize}
                    timezone={timezone}
                    visibleBars={VISIBLE_DAYS}
                    description={`Graphique en ligne du cours de ${instrument.name}, une séance par point, sur un an.`}
                  />
                </Suspense>
                <TakeawayLine>
                  {chartTakeaway(
                    sheet.bars,
                    "D1",
                    timezone,
                    instrument.tickSize,
                    priceUnitOf(instrument),
                  )}
                </TakeawayLine>
                <SourcesLine sources={sheet.chartSources} timezone={timezone} />
              </>
            )}
          </Card>
        )}
    </div>
  );
}
