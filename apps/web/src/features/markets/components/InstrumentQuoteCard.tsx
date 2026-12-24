import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { Card } from "@/shared/ui/Card";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { dayFiguresOf } from "../utils/day-figures";
import { quoteFreshness } from "../utils/quote-freshness";
import { DataModeBadge } from "./DataModeBadge";
import { LivePrice } from "./LivePrice";
import { PriceChange } from "./PriceChange";
import { priceUnitOf } from "../utils/price-unit";

/** Cotation en direct d'un instrument (UI-06) : dernier prix, variation, séance en cours. */
export function InstrumentQuoteCard({
  instrument,
  hasDayFigures = true,
  hasPrice = true,
  isCompact = false,
}: {
  instrument: InstrumentDetail;
  /** Faux dans l'Aperçu : le cours et sa nature sont déjà dans l'en-tête, une seule fois (EXT-242, ADR-115). */
  hasPrice?: boolean;
  /**
   * Faux dans l'Aperçu (EXT-230) : les chiffres de la séance y forment une rangée sous le graphique
   * (`DayStatsRow`) ; la carte garde le dernier cours, sa variation, son heure et sa fraîcheur.
   */
  hasDayFigures?: boolean;
  isCompact?: boolean;
}) {
  const { quotes, isLoading } = useLiveQuotes([instrument.symbol]);
  const { status } = useMarketFeedStatus();
  const timezone = usePreferencesStore((state) => state.timezone);
  const live = quotes[instrument.symbol];

  if (live === undefined) {
    return (
      <Card title="Cotation">
        <p className="text-sm text-text-muted">
          {isLoading
            ? "Chargement de la cotation…"
            : "Pas encore de cotation : le prix paraîtra dès sa publication."}
        </p>
      </Card>
    );
  }

  const quote = live.quote;
  const figures = dayFiguresOf(quote, instrument.tickSize);
  const source =
    status === null ? null : (
      <span className="inline-flex items-center gap-1">
        <DataModeBadge status={status} source={quote.source} provider={instrument.quoteProvider} />
        <InfoBubble code="data-mode" label="Mode des données" />
      </span>
    );

  return (
    <Card title="Cotation" actions={isCompact || !hasPrice ? undefined : source}>
      {isCompact && hasPrice && source !== null && <div className="mb-2">{source}</div>}
      {hasPrice && (
        <p className="flex flex-wrap items-center gap-x-4 text-sm text-text-muted">
          <TermLabel label="Dernier cours" code="last-price" />
          <TermLabel label="Variation depuis la clôture précédente" code="price-change" />
        </p>
      )}
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        {hasPrice && (
          <>
            <p className="text-2xl text-text" aria-live="off">
              <LivePrice live={live} tickSize={instrument.tickSize} />{" "}
              <span className="text-base text-text-muted">{priceUnitOf(instrument)}</span>
            </p>
            <PriceChange quote={quote} />
          </>
        )}
        <p className="text-sm text-text-muted">
          Mis à jour à{" "}
          <time dateTime={quote.generatedAt} className="font-numeric">
            {formatTime(new Date(quote.generatedAt), timezone)}
          </time>
        </p>
        <p className="w-full text-sm text-text-muted">
          {quoteFreshness(instrument, quote, status?.realDelayed, timezone).long}
        </p>
      </div>
      {hasDayFigures && (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
          {figures.map((figure) => (
            <div key={figure.label} className="flex min-w-0 flex-col">
              <dt className="text-sm text-text-muted">
                <TermLabel label={figure.label} code={figure.code} />
              </dt>
              <dd className="font-numeric text-text">{figure.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
