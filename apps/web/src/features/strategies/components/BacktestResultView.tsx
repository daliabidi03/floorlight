import type {
  BacktestResponse,
  StrategyResultResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { MoreDetails } from "@/shared/ui/MoreDetails";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { WorkspaceSection } from "@/shared/ui/WorkspaceSection";

import { BacktestFigures } from "./BacktestFigures";
import { BacktestGuide } from "./BacktestGuide";
import { BacktestMetricsTable } from "./BacktestMetricsTable";
import { BacktestReportButton } from "./BacktestReportButton";
import { DrawdownCard } from "./DrawdownCard";
import { EquityCurvesCard } from "./EquityCurvesCard";
import { MonthlyReturnsCard } from "./MonthlyReturnsCard";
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
      <Card isPanel title={backtest.name} actions={<BacktestReportButton backtest={backtest} />}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <h3 className="text-base font-semibold text-text">Résumé des performances</h3>
            {backtest.strategies.length > 1 && (
              <SelectField
                label="Stratégie détaillée"
                value={detailed.key}
                onChange={(event) => {
                  onDetailedChange(event.target.value);
                }}
                options={backtest.strategies.map((item) => ({
                  value: item.key,
                  label: item.name,
                }))}
                className="w-full"
              />
            )}
          </div>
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
      {/* L'analyse complémentaire de la stratégie détaillée (EXT-236) : ses mois et ses baisses,
          lus dans les mesures du moteur (EXT-237) */}
      <WorkspaceSection
        className="mt-4"
        title="Analyse complémentaire"
        subtitle={`Mois par mois et baisses de ${detailed.name}.`}
      >
        {/* Côte à côte dès 1 536 px seulement : à 1 440 px, chacun n'aurait que 270 px (critique du
            23/11/2026) */}
        <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2 2xl:items-start">
          <MonthlyReturnsCard strategy={detailed} symbol={backtest.symbol} />
          <DrawdownCard strategy={detailed} symbol={backtest.symbol} />
        </div>
      </WorkspaceSection>
    </div>
  );
}

/**
 * Sous l'espace de travail : les mesures de toutes les stratégies côte à côte, puis ce qui explique
 * le résultat, en deux colonnes plutôt qu'à la file (EXT-236) : à gauche l'explication, à droite
 * les règles, la méthode et l'avertissement. Un résultat passé ne promet rien.
 */
export function BacktestMeasures({ backtest }: { backtest: BacktestResponse }) {
  return (
    <WorkspaceSection
      title="Comparer et comprendre"
      subtitle="Les mesures de chaque stratégie, puis ce qui explique le résultat."
    >
      <Card isPanel title="Mesures de chaque stratégie" headingLevel={3}>
        <BacktestMetricsTable backtest={backtest} />
      </Card>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
        <div className="min-w-0 xl:col-span-7">
          <StrategyExplanationCard backtest={backtest} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:sticky xl:top-4 xl:col-span-5">
          <StrategyRulesCard backtest={backtest} />
          <BacktestGuide />
          <Notice tone="info" title="Simulation éducative">
            Un résultat passé ne promet rien pour l'avenir. Aucun conseil en investissement.
          </Notice>
        </div>
      </div>
    </WorkspaceSection>
  );
}
