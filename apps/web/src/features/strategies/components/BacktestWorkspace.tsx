import { useState } from "react";

import type {
  BacktestResponse,
  StrategyTemplateResponse,
} from "@/shared/lib/api/generated/market-engine";

import { BacktestResultView } from "./BacktestResultView";
import { PositionsOutcomeCard } from "./PositionsOutcomeCard";
import { RobustnessCard } from "./RobustnessCard";
import { TradesJournalCard } from "./TradesJournalCard";

interface BacktestWorkspaceProps {
  backtest: BacktestResponse;
  /** Null tant que la bibliothèque n'est pas lue : les tests de robustesse attendent. */
  templates: StrategyTemplateResponse[] | null;
  canGoLive: boolean;
}

/**
 * Le résultat dans l'espace de travail de la page (EXT-232) : trois cases de la grille de
 * `StrategiesPage`, à côté des réglages. Au centre, le résultat, ses courbes et son analyse
 * complémentaire ; à droite, les positions gagnantes et perdantes, le journal des ordres de la
 * stratégie détaillée et les tests de robustesse (EXT-236). La barre d'état ferme la page. La stratégie détaillée est d'abord la dernière, comme dans « Pourquoi ce résultat ».
 */
export function BacktestWorkspace({ backtest, templates, canGoLive }: BacktestWorkspaceProps) {
  const [detailedKey, setDetailedKey] = useState(backtest.strategies.at(-1)?.key ?? "");
  const detailed =
    backtest.strategies.find((strategy) => strategy.key === detailedKey) ?? backtest.strategies[0];
  return (
    <>
      <div className="min-w-0 lg:col-span-7 xl:col-span-1">
        {detailed !== undefined && (
          <BacktestResultView
            backtest={backtest}
            detailed={detailed}
            onDetailedChange={setDetailedKey}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 lg:col-start-6 xl:col-span-1 xl:col-start-auto">
        {detailed !== undefined && (
          <PositionsOutcomeCard strategy={detailed} currency={backtest.currency} />
        )}
        {detailed !== undefined && (
          <TradesJournalCard
            strategy={detailed}
            currency={backtest.currency}
            symbol={backtest.symbol}
          />
        )}
        {templates !== null && (
          <RobustnessCard backtest={backtest} templates={templates} canGoLive={canGoLive} />
        )}
      </div>
    </>
  );
}
