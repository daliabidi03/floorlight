import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";

/**
 * Ce que fait chaque stratégie testée, en français simple (la rédaction du serveur) : celles de la
 * bibliothèque avec leurs paramètres, et celles construites sans code.
 */
export function StrategyRulesCard({ backtest }: { backtest: BacktestResponse }) {
  return (
    <Card title="Règles de chaque stratégie" headingLevel={3}>
      <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {backtest.strategies.map((strategy) => (
          <div key={strategy.key} className="flex flex-col gap-1">
            <dt className="font-medium text-text">
              {strategy.name}
              {strategy.templateId === null && (
                <span className="ml-2 text-xs font-normal text-text-muted">
                  construite sans code
                </span>
              )}
            </dt>
            <dd>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-text-muted">
                {strategy.rulesText.map((sentence) => (
                  <li key={sentence}>{sentence}</li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
