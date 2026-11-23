import { useState } from "react";

import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { Card } from "@/shared/ui/Card";
import { SelectField } from "@/shared/ui/SelectField";

/**
 * Pourquoi ce résultat (EXT-34) : pour la stratégie choisie, la comparaison à l'achat-conservation,
 * ses meilleure et pire opérations, ses mois décisifs, l'effet des frais, l'origine de sa plus forte
 * baisse et une conclusion. Chaque phrase est calculée par le serveur à partir des chiffres.
 */
export function StrategyExplanationCard({ backtest }: { backtest: BacktestResponse }) {
  const [key, setKey] = useState(backtest.strategies.at(-1)?.key ?? "");
  const strategy = backtest.strategies.find((item) => item.key === key) ?? backtest.strategies[0];
  if (strategy === undefined) {
    return null;
  }
  return (
    <Card
      isPanel
      title="Pourquoi ce résultat"
      description="Chaque phrase est calculée à partir des résultats, jamais écrite à l'avance."
      headingLevel={3}
    >
      <div className="flex flex-col gap-4">
        {backtest.strategies.length > 1 && (
          <SelectField
            label="Stratégie expliquée"
            value={strategy.key}
            onChange={(event) => {
              setKey(event.target.value);
            }}
            options={backtest.strategies.map((item) => ({ value: item.key, label: item.name }))}
            className="sm:w-80"
          />
        )}
        <dl aria-label={`Rapport expliqué : ${strategy.name}`} className="flex flex-col gap-3">
          {strategy.explanation.map((section) => (
            <div key={section.title} className="flex flex-col gap-1">
              <dt className="font-medium text-text">{section.title}</dt>
              {section.sentences.map((sentence) => (
                <dd key={sentence} className="text-sm text-text-muted">
                  {sentence}
                </dd>
              ))}
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}
