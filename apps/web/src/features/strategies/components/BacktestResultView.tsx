import { formatDate, formatDateTime } from "@/shared/i18n/format";
import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { DataBadge } from "@/shared/ui/DataBadge";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";
import { TermLabel } from "@/shared/ui/TermLabel";

import { money } from "../utils/backtest-format";
import { BacktestGuide } from "./BacktestGuide";
import { BacktestMetricsTable } from "./BacktestMetricsTable";
import { BacktestReportButton } from "./BacktestReportButton";
import { EquityCurvesCard } from "./EquityCurvesCard";
import { StrategyExplanationCard } from "./StrategyExplanationCard";
import { StrategyRulesCard } from "./StrategyRulesCard";

/**
 * Le résultat d'un backtest : ce qui a été testé et comment (sources, modèle d'exécution, garde
 * contre le biais d'anticipation), puis les courbes superposées. Les mesures sont à part
 * (`BacktestMeasures`), sur toute la largeur.
 */
export function BacktestResultView({ backtest }: { backtest: BacktestResponse }) {
  return (
    <div className="flex flex-col gap-6">
      <Card
        title={backtest.name}
        description={`Calculé le ${formatDateTime(backtest.createdAt)}`}
        actions={<BacktestReportButton backtest={backtest} />}
      >
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-text-muted">Instrument</dt>
            <dd className="font-numeric text-text">{backtest.symbol}</dd>
          </div>
          <div>
            <dt className="text-text-muted">Période</dt>
            <dd className="text-text">
              du {formatDate(backtest.firstDay)} au {formatDate(backtest.lastDay)}
            </dd>
          </div>
          <div>
            <dt className="text-text-muted">Capital de départ</dt>
            <dd className="font-numeric text-text">
              {money(backtest.initialCapital, backtest.currency)}
            </dd>
          </div>
        </dl>
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-text-muted">
          <DataBadge kind={backtest.isSynthetic ? "synthetic" : "historical"} />
          Source :{" "}
          {backtest.sources.map((source) => `${source.name} — ${source.licence}`).join(" · ")}
        </p>
        <p className="mt-3 text-sm text-text-muted">
          Sans <TermLabel label="biais d'anticipation" code="look-ahead-bias" /> : la stratégie ne
          voit que les cours déjà connus.
        </p>
        <div className="mt-2">
          <MoreDetails label="Comment c'est calculé">
            <p className="text-sm text-text-muted">
              Chaque jour, la stratégie décide à la clôture. Son ordre passe le lendemain à
              l'ouverture, avec la fourchette et les frais du trading manuel.
            </p>
            <p className="text-sm text-text-muted">
              Modèle d'exécution {backtest.executionModelVersion}, paramètres version{" "}
              {backtest.executionParametersVersion}. Sharpe calculé avec un taux sans risque nul.
            </p>
          </MoreDetails>
        </div>
      </Card>
      <EquityCurvesCard backtest={backtest} />
    </div>
  );
}

/**
 * Les mesures côte à côte, sur toute la largeur de l'écran (dix colonnes), et l'avertissement :
 * un résultat passé ne promet rien.
 */
export function BacktestMeasures({ backtest }: { backtest: BacktestResponse }) {
  return (
    <div className="flex flex-col gap-6">
      <Card title="Mesures de chaque stratégie" headingLevel={3}>
        <BacktestMetricsTable backtest={backtest} />
      </Card>
      <BacktestGuide />
      <StrategyExplanationCard backtest={backtest} />
      <StrategyRulesCard backtest={backtest} />
      <Notice tone="info" title="Simulation éducative">
        Un résultat passé ne promet rien pour l'avenir. Aucun conseil en investissement.
      </Notice>
    </div>
  );
}
