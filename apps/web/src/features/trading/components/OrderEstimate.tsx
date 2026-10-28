import { ProblemNotice } from "@/features/auth/components/ProblemNotice";
import { DATA_KIND_OF_SOURCE } from "@/features/markets/utils/labels";
import { formatPrice } from "@/features/markets/utils/price-format";
import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatAmount } from "@/shared/i18n/currencies";
import { formatDateTime, formatNumber, formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type { DataSource } from "@/shared/lib/api/generated/market-engine";
import type { OrderPreviewResponse } from "@/shared/lib/api/generated/core-api";
import type { ProblemDetails } from "@/shared/lib/api/problem";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Notice } from "@/shared/ui/Notice";
import { Skeleton } from "@/shared/ui/Skeleton";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";

const WAIT_EXPLANATIONS: Record<NonNullable<OrderPreviewResponse["waitReason"]>, string> = {
  MARKET_CLOSED: "La place est fermée : l'ordre attendrait son ouverture.",
  LIMIT_NOT_REACHED: "Le cours n'atteint pas votre limite : l'ordre attendrait.",
  STOP_NOT_TRIGGERED: "Le cours n'a pas atteint le seuil : l'ordre attendrait son déclenchement.",
};

/** Ce qui s'exécuterait maintenant, en devise de cotation. */
interface EstimatedFill {
  price: string;
  notional: string;
  commission: string;
  spreadCost: string;
  impactCost: string;
}

function estimatedFill(preview: OrderPreviewResponse): EstimatedFill | null {
  const { price, notional, commission, spreadCost, impactCost } = preview;
  if (
    price === null ||
    notional === null ||
    commission === null ||
    spreadCost === null ||
    impactCost === null
  ) {
    return null;
  }
  return { price, notional, commission, spreadCost, impactCost };
}

/** Part des coûts (fourchette, glissement, frais) dans le montant échangé. */
function costShare(fill: EstimatedFill): number {
  const costs = Number(fill.spreadCost) + Number(fill.impactCost) + Number(fill.commission);
  return costs / Number(fill.notional);
}

interface OrderEstimateProps {
  preview: OrderPreviewResponse | null;
  problem: ProblemDetails | null;
  isLoading: boolean;
  /** Devise de cotation de l'instrument */
  currency: string;
  /** Pas de cotation : les prix s'écrivent avec ses décimales */
  tickSize: string;
}

/**
 * Estimation au prix du moment (TRD-02) : ce que coûterait l'ordre, frais et conversion compris,
 * avant de l'envoyer. Calculée par le même modèle d'exécution que l'ordre lui-même.
 */
export function OrderEstimate({
  preview,
  problem,
  isLoading,
  currency,
  tickSize,
}: OrderEstimateProps) {
  const timezone = usePreferencesStore((state) => state.timezone);
  if (problem !== null) {
    return <ProblemNotice problem={problem} />;
  }
  if (isLoading && preview === null) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (preview === null) {
    return (
      <p className="text-sm text-text-muted">
        Remplissez l'ordre : son coût estimé s'affiche ici, au prix du moment.
      </p>
    );
  }
  const reference = preview.referenceCurrency as ReferenceCurrency;
  const fill = estimatedFill(preview);
  if (fill === null) {
    return (
      <Notice tone="info" title="L'ordre attendrait">
        <p>{preview.waitReason === null ? "" : WAIT_EXPLANATIONS[preview.waitReason]}</p>
        <p className="mt-1 text-xs text-text-muted">
          Un ordre « jour » expirerait le {formatDateTime(preview.sessionClosesAt, timezone)}.
        </p>
      </Notice>
    );
  }
  const isConverted = preview.exchangePairs !== "";
  return (
    <div aria-live="polite" className="flex flex-col gap-3">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-text-muted">Prix estimé</dt>
          <dd className="font-numeric">
            {formatPrice(fill.price, tickSize)} {currency}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Montant</dt>
          <dd className="font-numeric">
            {formatNumber(fill.notional)} {currency}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">
            <TermLabel label="Fourchette" code="bid-ask-spread" />
          </dt>
          <dd className="font-numeric">
            {formatNumber(fill.spreadCost)} {currency}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">
            <TermLabel label="Glissement" code="slippage" />
          </dt>
          <dd className="font-numeric">
            {formatNumber(fill.impactCost)} {currency}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">
            <TermLabel label="Frais de courtage" code="brokerage-fee" />
          </dt>
          <dd className="font-numeric">
            {formatNumber(fill.commission)} {currency}
          </dd>
        </div>
        {preview.settlement !== null && preview.fee !== null && (
          <div>
            <dt className="text-text-muted">Total en {reference}</dt>
            <dd className="font-numeric">
              {formatAmount(Number(preview.settlement) + Number(preview.fee), reference)}
            </dd>
          </div>
        )}
        {isConverted && (
          <div className="sm:col-span-2">
            <dt className="text-text-muted">
              <TermLabel label="Taux de change" code="exchange-rate" />
            </dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="font-numeric">
                1 {currency} = {formatPlainNumber(preview.exchangeRate, 6)} {reference}
              </span>
              <span className="text-text-muted">
                ({preview.exchangePairs.replace(" ", " puis ")})
              </span>
              <DataBadge kind={DATA_KIND_OF_SOURCE[preview.exchangeRateSource as DataSource]} />
            </dd>
          </div>
        )}
        {preview.cashAfter !== null && (
          <div className="sm:col-span-2">
            <dt className="text-text-muted">
              <TermLabel label="Liquidités après l'ordre" code="available-cash" />
            </dt>
            <dd className="font-numeric">{formatAmount(preview.cashAfter, reference)}</dd>
          </div>
        )}
      </dl>
      <TakeawayLine>
        les coûts (fourchette, glissement et frais) font {formatRate(costShare(fill))} du montant ;
        le prix réel est celui du moment de l'envoi.
      </TakeawayLine>
    </div>
  );
}
