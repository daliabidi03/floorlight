import type { BondFundamentalsResponse, BondTerms } from "@/shared/lib/api/generated/market-engine";
import {
  formatDate,
  formatDateTime,
  formatDayIn,
  formatNumber,
  formatRate,
} from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Notice } from "@/shared/ui/Notice";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { bondTakeaway, formatRatioPercent, ISSUER_COUNTRY_LABELS } from "../utils/fundamentals";
import { DATA_KIND_OF_SOURCE, SOURCE_LABELS } from "../utils/labels";
import { IssuerRatingsTable } from "./IssuerRatingsTable";
import { OfficialCurveLine } from "./OfficialCurveLine";

/** Une courbe de taux officielle est datée de sa journée, en UTC, par market-engine. */
const CURVE_DAY_TIMEZONE = "UTC";

interface BondFundamentalsProps {
  terms: BondTerms;
  bond: BondFundamentalsResponse;
  timezone: string;
}

/**
 * Fiche fondamentale d'une obligation (ANA-02) : coupon, échéance, rendement actuariel au dernier
 * prix (F-ANA-11) et notations de l'État émetteur.
 */
export function BondFundamentals({ terms, bond, timezone }: BondFundamentalsProps) {
  const { price } = bond;
  const takeaway = bondTakeaway(
    bond.yieldToMaturity,
    price?.value ?? null,
    terms.couponRate,
    terms.maturityDate,
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Rendement actuariel"
          value={
            bond.yieldToMaturity === null ? "—" : formatRatioPercent(String(bond.yieldToMaturity))
          }
          glossaryCode="yield-to-maturity"
          {...(price === null
            ? {}
            : { badge: <DataBadge kind={DATA_KIND_OF_SOURCE[price.source]} /> })}
        />
        <KpiCard label="Coupon annuel" value={formatRate(terms.couponRate)} glossaryCode="coupon" />
        <KpiCard
          label={`Échéance, dans ${formatNumber(bond.yearsToMaturity, 1)} ans`}
          value={formatDate(terms.maturityDate)}
          glossaryCode="maturity"
        />
        <KpiCard
          label="Prix (pour 100)"
          value={price === null ? "—" : formatNumber(price.value, 3)}
          glossaryCode="par-value"
        />
      </div>
      {price === null ? (
        <Notice tone="info" title="Rendement en attente">
          Aucun prix n'est encore publié pour cette obligation : le rendement apparaîtra avec la
          première cotation.
        </Notice>
      ) : (
        <p className="text-sm text-text-muted">
          Calculé au prix de {formatNumber(price.value, 3)} ({SOURCE_LABELS[price.source]}) du{" "}
          {
            // Une courbe vaut pour sa journée : la date seule, sans heure inventée
            price.source === "COMPUTED_FROM_CURVE"
              ? formatDayIn(price.at, CURVE_DAY_TIMEZONE)
              : formatDateTime(price.at, timezone)
          }
          , pour un règlement le {formatDate(bond.settlement)}
          {price.source === "HISTORICAL_REPLAY" ? " (date rejouée)" : ""}.
        </p>
      )}
      {bond.officialCurve !== null && (
        <OfficialCurveLine
          curve={bond.officialCurve}
          priceSource={price?.source ?? null}
          timezone={timezone}
        />
      )}
      {bond.ratings.length > 0 && (
        <IssuerRatingsTable
          ratings={bond.ratings}
          country={ISSUER_COUNTRY_LABELS[bond.issuerCountry ?? ""] ?? terms.issuer}
        />
      )}
      {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
    </div>
  );
}
