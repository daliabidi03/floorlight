import type {
  EquityFundamentalsResponse,
  RatiosStatus,
} from "@/shared/lib/api/generated/market-engine";
import { formatDateTime, formatNumber } from "@/shared/i18n/format";
import { DataBadge } from "@/shared/ui/DataBadge";
import { KpiCard } from "@/shared/ui/KpiCard";
import { Notice } from "@/shared/ui/Notice";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import {
  conversionSentence,
  equityTakeaway,
  filingLabel,
  formatAccountAmount,
  formatMultiple,
  formatRatioPercent,
  METRIC_LABELS,
  RATIO_EXPLANATIONS,
} from "../utils/fundamentals";
import { MODE_LABELS } from "../utils/labels";
import { EquityAccountsTable } from "./EquityAccountsTable";

const MISSING_RATIOS: Record<Exclude<RatiosStatus, "COMPUTED">, { title: string; text: string }> = {
  REPLAY: {
    title: "Ratios au cours non calculés pendant le rejeu",
    text: "Le cours rejoué date d'une autre époque que les comptes : les comparer donnerait un PER trompeur.",
  },
  NO_PRICE: {
    title: "Ratios au cours en attente",
    text: "Aucun cours n'est encore publié pour cette action : le PER et le rendement apparaîtront avec la première cotation.",
  },
  NO_CONVERSION: {
    title: "Ratios au cours en attente",
    text: "Les comptes ne sont pas publiés dans la devise du cours, et le cours de la paire de devises n'est pas encore publié.",
  },
};

const DATA_KIND_OF_PRICE = {
  SIMULATED: "simulated",
  HISTORICAL_REPLAY: "replay",
  REAL_DELAYED: "real-delayed",
} as const;

interface EquityFundamentalsProps {
  name: string;
  equity: EquityFundamentalsResponse;
  timezone: string;
}

/**
 * Fiche fondamentale d'une action (ANA-02) : 4 indicateurs clés au cours du moment, puis les
 * comptes de l'exercice et la ligne « À retenir ».
 */
export function EquityFundamentals({ name, equity, timezone }: EquityFundamentalsProps) {
  const { ratios, price } = equity;
  const report = equity.figures[0];
  const eps = equity.figures.find((figure) => figure.metric === "DILUTED_EPS");
  const isBank = ratios.bankLeverage !== null;
  const takeaway = equityTakeaway(name, equity);
  const priceBadge =
    price === null ? undefined : <DataBadge kind={DATA_KIND_OF_PRICE[price.source]} />;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="PER"
          value={ratios.priceEarnings === null ? "—" : formatMultiple(ratios.priceEarnings)}
          info={RATIO_EXPLANATIONS.priceEarnings}
          badge={priceBadge}
        />
        <KpiCard
          label="Rendement du dividende"
          value={ratios.dividendYield === null ? "—" : formatRatioPercent(ratios.dividendYield)}
          info={RATIO_EXPLANATIONS.dividendYield}
          badge={priceBadge}
        />
        {eps !== undefined && (
          <KpiCard
            label={`BPA dilué ${String(equity.fiscalYear)}`}
            value={formatAccountAmount(eps.metric, eps.value, eps.currency)}
            {...(eps.growth === null ? {} : { change: Number(eps.growth), period: "sur un an" })}
            info={{
              term: METRIC_LABELS.DILUTED_EPS.label,
              definition: METRIC_LABELS.DILUTED_EPS.definition,
              example: METRIC_LABELS.DILUTED_EPS.example,
            }}
          />
        )}
        {isBank ? (
          <KpiCard
            label="Levier bancaire"
            value={formatMultiple(ratios.bankLeverage ?? "0")}
            info={RATIO_EXPLANATIONS.bankLeverage}
          />
        ) : (
          <KpiCard
            label="Endettement"
            value={ratios.gearing === null ? "—" : formatRatioPercent(ratios.gearing)}
            info={RATIO_EXPLANATIONS.gearing}
          />
        )}
      </div>
      {price !== null && equity.ratiosStatus === "COMPUTED" && (
        <p className="text-sm text-text-muted">
          Ratios au cours de {formatNumber(price.value)} {price.currency} (
          {MODE_LABELS[price.source]}) du {formatDateTime(price.at, timezone)}.
          {conversionSentence(equity) !== null && ` ${conversionSentence(equity) ?? ""}`}
        </p>
      )}
      {equity.ratiosStatus !== "COMPUTED" && (
        <Notice tone="info" title={MISSING_RATIOS[equity.ratiosStatus].title}>
          {MISSING_RATIOS[equity.ratiosStatus].text}
        </Notice>
      )}
      <EquityAccountsTable equity={equity} />
      {report !== undefined && (
        <p className="text-sm text-text-muted">
          Chiffres lus dans le{" "}
          <a
            href={report.filingUrl}
            target="_blank"
            rel="noreferrer"
            className="text-text underline"
          >
            {filingLabel(report.source, equity.fiscalYear)}
          </a>
          .
        </p>
      )}
      {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
    </div>
  );
}
