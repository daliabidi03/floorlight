import { useState } from "react";

import type {
  BacktestResponse,
  StrategyTemplateResponse,
} from "@/shared/lib/api/generated/market-engine";

import { BacktestResultView } from "./BacktestResultView";
import { RobustnessCard } from "./RobustnessCard";
import { StrategyJournalCard } from "./StrategyJournalCard";

interface BacktestWorkspaceProps {
  backtest: BacktestResponse;
  /** Null tant que la bibliothèque n'est pas lue : les tests de robustesse attendent. */
  templates: StrategyTemplateResponse[] | null;
  canGoLive: boolean;
}

/**
 * Le résultat dans l'espace de travail de la page (EXT-232 ; composition de l'image 1,
 * EXT-236-R2) : deux cases de la grille de `StrategiesPage`, à côté des réglages. Au centre, le
 * panneau des résultats (courbe, puis chiffres) et ses onglets d'analyse ; à droite, le journal de
 * stratégie (ce backtest, les autres chiffres, les derniers backtests, l'avertissement) puis les
 * tests de robustesse. La stratégie détaillée est d'abord la dernière, comme dans « Pourquoi ce
 * résultat ».
 */
export function BacktestWorkspace({ backtest, templates, canGoLive }: BacktestWorkspaceProps) {
  const [detailedKey, setDetailedKey] = useState(backtest.strategies.at(-1)?.key ?? "");
  const detailed =
    backtest.strategies.find((strategy) => strategy.key === detailedKey) ?? backtest.strategies[0];
  return (
    <>
      <div className="min-w-0 lg:col-span-7 2xl:col-span-1">
        {detailed !== undefined && (
          <BacktestResultView
            backtest={backtest}
            detailed={detailed}
            onDetailedChange={setDetailedKey}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:col-start-6 2xl:col-span-1 2xl:col-start-auto">
        <StrategyJournalCard backtest={backtest} detailed={detailed ?? null} />
        {templates !== null && (
          <RobustnessCard backtest={backtest} templates={templates} canGoLive={canGoLive} />
        )}
      </div>
    </>
  );
}
