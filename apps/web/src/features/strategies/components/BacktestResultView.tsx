import type {
  BacktestResponse,
  StrategyResultResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";

import { BacktestFigures } from "./BacktestFigures";
import { BacktestGuide } from "./BacktestGuide";
import { BacktestMetricsTable } from "./BacktestMetricsTable";
import { BacktestReportButton } from "./BacktestReportButton";
import { EquityCurvesCard } from "./EquityCurvesCard";
import { StrategyExplanationCard } from "./StrategyExplanationCard";
import { StrategyRulesCard } from "./StrategyRulesCard";

interface BacktestResultViewProps {
  backtest: BacktestResponse;
  /** La stratégie dont la bande de chiffres et le journal des ordres disent le détail. */
  detailed: StrategyResultResponse;
  onDetailedChange: (key: string) => void;
}

/**
 * Le résultat d'un backtest, au centre de l'espace de travail (EXT-232) : son nom et son rapport,
 * la stratégie détaillée et ses chiffres, puis les courbes superposées (la légende masque ou
 * remontre chaque courbe, dont la référence achat-conservation). Ce qui a été rejoué et comment est
 * dans la barre d'état ; les mesures comparées sont à part (`BacktestMeasures`), sur toute la largeur.
 */
export function BacktestResultView({
  backtest,
  detailed,
  onDetailedChange,
}: BacktestResultViewProps) {
  return (
    <div className="flex flex-col gap-6">
      <Card title={backtest.name} actions={<BacktestReportButton backtest={backtest} />}>
        <div className="flex flex-col gap-4">
          {backtest.strategies.length > 1 && (
            <SelectField
              label="Stratégie détaillée"
              value={detailed.key}
              onChange={(event) => {
                onDetailedChange(event.target.value);
              }}
              options={backtest.strategies.map((item) => ({ value: item.key, label: item.name }))}
              className="sm:w-80"
            />
          )}
          <BacktestFigures
            strategy={detailed}
            currency={backtest.currency}
            initialCapital={backtest.initialCapital}
          />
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
