import type { InstrumentDetail } from "@/shared/lib/api/generated/market-engine";
import { formatNumber, formatTime } from "@/shared/i18n/format";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import type { GlossaryCode } from "@/shared/lib/glossary";
import { Card } from "@/shared/ui/Card";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TermLabel } from "@/shared/ui/TermLabel";

import { useLiveQuotes } from "../hooks/useLiveQuotes";
import { useMarketFeedStatus } from "../hooks/useMarketFeedStatus";
import { formatPrice } from "../utils/price-format";
import { DataModeBadge } from "./DataModeBadge";
import { LivePrice } from "./LivePrice";
import { PriceChange } from "./PriceChange";

/** Cotation en direct d'un instrument (UI-06) : dernier prix, variation, séance en cours. */
export function InstrumentQuoteCard({ instrument }: { instrument: InstrumentDetail }) {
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
            : "Pas encore de cotation : le prix apparaîtra dès que le moteur de marché en publiera un."}
        </p>
      </Card>
    );
  }

  const quote = live.quote;
  const figures: { label: string; code: GlossaryCode; value: string }[] = [
    { label: "Ouverture", code: "open-price", value: formatPrice(quote.open, instrument.tickSize) },
    { label: "Plus haut", code: "day-high", value: formatPrice(quote.high, instrument.tickSize) },
    { label: "Plus bas", code: "day-low", value: formatPrice(quote.low, instrument.tickSize) },
    {
      label: "Clôture précédente",
      code: "previous-close",
      value: formatPrice(quote.previousClose, instrument.tickSize),
    },
    {
      label: "Volume de la séance",
      code: "volume",
      value: quote.volume > 0 ? formatNumber(quote.volume, 0) : "non disponible",
    },
  ];

  return (
    <Card
      title="Cotation"
      actions={
        status === null ? undefined : (
          <span className="inline-flex items-center gap-1">
            <DataModeBadge status={status} source={quote.source} />
            <InfoBubble code="data-mode" label="Mode des données" />
          </span>
        )
      }
    >
      <p className="flex flex-wrap items-center gap-x-4 text-sm text-text-muted">
        <TermLabel label="Dernier cours" code="last-price" />
        <TermLabel label="Variation depuis la clôture précédente" code="price-change" />
      </p>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <p className="text-2xl text-text" aria-live="off">
          <LivePrice live={live} tickSize={instrument.tickSize} />{" "}
          <span className="text-base text-text-muted">{instrument.currency}</span>
        </p>
        <PriceChange quote={quote} />
        <p className="text-sm text-text-muted">
          Mis à jour à{" "}
          <time dateTime={quote.generatedAt} className="font-numeric">
            {formatTime(new Date(quote.generatedAt), timezone)}
          </time>
          {quote.source === "REAL_DELAYED" && (
            <>
              {" "}
              · cours de{" "}
              <time dateTime={quote.quotedAt} className="font-numeric">
                {formatTime(new Date(quote.quotedAt), timezone)}
              </time>{" "}
              sur sa place, différé par le fournisseur
            </>
          )}
        </p>
      </div>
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
    </Card>
  );
}
