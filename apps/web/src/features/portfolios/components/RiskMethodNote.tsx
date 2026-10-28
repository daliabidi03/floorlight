import type { ReferenceCurrency } from "@/shared/i18n/currencies";
import { formatDate, formatPlainNumber, formatRate } from "@/shared/i18n/format";
import type { PortfolioRiskResponse } from "@/shared/lib/api/generated/core-api";
import { TermLabel } from "@/shared/ui/TermLabel";

import { ZONE_NAMES, varTitle } from "../utils/risk";

/** Comment les indicateurs sont calculés : fenêtre, indice, taux sans risque, tirage, sources. */
export function RiskMethodNote({
  risk,
  currency,
}: {
  risk: PortfolioRiskResponse;
  currency: ReferenceCurrency;
}) {
  const riskFreeSource = risk.sources.find((source) => source.code === risk.riskFreeRateSource);
  const zone = risk.riskFreeRateZone ?? "";
  const isCashPenalized =
    (risk.riskFreeRate ?? 0) > 0 &&
    (risk.exposure.grossExposure ?? 1) < 1 &&
    risk.sharpeRatio !== null;
  const riskFreeText =
    risk.riskFreeRate === null
      ? `aucun taux directeur n'est suivi pour le ${currency}, il compte pour 0 %.`
      : `${formatRate(risk.riskFreeRate, 2)}, taux directeur (${ZONE_NAMES[zone] ?? zone}, ${risk.riskFreeRatePeriod ?? ""})${riskFreeSource === undefined ? "" : `, source : ${riskFreeSource.name}`}.`;
  return (
    <div className="mt-4 flex flex-col gap-1 text-xs text-text-muted">
      {risk.firstDay !== null && risk.lastDay !== null && (
        <p>
          <TermLabel label="Simulation historique" code="historical-simulation" /> :{" "}
          {String(risk.observations)} séances communes, du {formatDate(risk.firstDay)} au{" "}
          {formatDate(risk.lastDay)} ; {varTitle(risk)}. Monte Carlo :{" "}
          {formatPlainNumber(risk.simulations)} séances tirées, graine fixe (même résultat à chaque
          calcul).
        </p>
      )}
      <p>
        <TermLabel label="Indice de référence" code="benchmark-index" /> : {risk.benchmark.name} (
        {risk.benchmark.symbol})
        {risk.benchmark.isClosestAvailable &&
          ` — aucun indice n'est suivi en ${currency} : c'est le plus proche.`}
      </p>
      <p>
        <TermLabel label="Taux sans risque" code="risk-free-rate" /> : {riskFreeText}
      </p>
      {isCashPenalized && (
        <p>
          Les liquidités ne rapportent pas d'intérêts dans le simulateur : face au taux sans risque,
          elles font baisser les ratios de Sharpe et de Sortino, d'autant plus que la volatilité du
          portefeuille est faible.
        </p>
      )}
      {risk.sources.length > 0 && (
        <p>
          Sources : {risk.sources.map((source) => `${source.name} (${source.licence})`).join(" ; ")}
          .
        </p>
      )}
      {!risk.isValuationComplete && (
        <p>
          Valeur estimée : un cours ou un taux manque, la position concernée compte pour ce qu'elle
          a coûté.
        </p>
      )}
    </div>
  );
}
