import { formatPercent } from "@/shared/i18n/format";
import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";

import { type ComparedSeries, letterOf, MAX_COMPARED_SERIES } from "../utils/comparison";

interface ComparedSeriesPickerProps {
  backtests: BacktestResponse[];
  candidates: ComparedSeries[];
  chosenKeys: string[];
  onChange: (keys: string[]) => void;
}

/**
 * Les courbes à superposer, groupées par backtest (A à D) : six au plus, une par couleur du
 * graphique ; au-delà, les cases restantes se désactivent.
 */
export function ComparedSeriesPicker({
  backtests,
  candidates,
  chosenKeys,
  onChange,
}: ComparedSeriesPickerProps) {
  const isFull = chosenKeys.length >= MAX_COMPARED_SERIES;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {backtests.map((backtest, rank) => (
        <fieldset key={backtest.id} className="flex flex-col gap-1 text-sm">
          <legend className="mb-1 font-semibold text-text">
            {letterOf(rank)} · {backtest.name}
          </legend>
          {candidates
            .filter((candidate) => candidate.backtest.id === backtest.id)
            .map((candidate) => {
              const isChosen = chosenKeys.includes(candidate.key);
              return (
                <label key={candidate.key} className="flex min-h-10 items-center gap-2 text-text">
                  <input
                    type="checkbox"
                    checked={isChosen}
                    disabled={!isChosen && isFull}
                    onChange={() => {
                      onChange(
                        isChosen
                          ? chosenKeys.filter((key) => key !== candidate.key)
                          : [...chosenKeys, candidate.key],
                      );
                    }}
                    className="size-4 accent-[var(--accent)]"
                  />
                  {candidate.strategy.name}
                  <span className="font-numeric text-text-muted">
                    {formatPercent(candidate.strategy.metrics.totalReturn)}
                  </span>
                </label>
              );
            })}
        </fieldset>
      ))}
      <p className="text-sm text-text-muted md:col-span-2" aria-live="polite">
        {chosenKeys.length} courbe{chosenKeys.length > 1 ? "s" : ""} sur {MAX_COMPARED_SERIES} au
        plus.
      </p>
    </div>
  );
}
