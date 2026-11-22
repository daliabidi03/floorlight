import { useState } from "react";

import { usePortfolios } from "@/features/portfolios/hooks/usePortfolios";
import type { BacktestResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useStartLiveStrategy } from "../hooks/useLiveStrategies";

interface GoLiveFormProps {
  backtest: BacktestResponse;
  /** La stratégie choisie dans la carte « Peut-on croire ce résultat ? ». */
  strategyKey: string;
}

/** Brancher la stratégie choisie sur un portefeuille, avec un capital à ne pas dépasser. */
export function GoLiveForm({ backtest, strategyKey }: GoLiveFormProps) {
  const { portfolios } = usePortfolios();
  const [portfolioId, setPortfolioId] = useState("");
  const [capital, setCapital] = useState("1000");
  const [isStarted, setIsStarted] = useState(false);
  const live = useStartLiveStrategy(() => {
    setIsStarted(true);
  });
  const chosenPortfolioId = portfolioId === "" ? (portfolios?.[0]?.id ?? "") : portfolioId;

  if (portfolios !== null && portfolios.length === 0) {
    return (
      <p className="text-sm text-text-muted">
        Ouvrez d'abord un portefeuille : une stratégie en direct y passe ses ordres.
      </p>
    );
  }
  return (
    <form
      className="@container flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        setIsStarted(false);
        live.start({
          backtestId: backtest.id,
          strategyKey,
          portfolioId: chosenPortfolioId,
          allocatedCapital: capital,
        });
      }}
    >
      <div className="grid grid-cols-1 gap-3 @md:max-w-2xl @md:grid-cols-2">
        <SelectField
          label="Portefeuille"
          value={chosenPortfolioId}
          options={(portfolios ?? []).map((item) => ({ value: item.id, label: item.name }))}
          onChange={(event) => {
            setPortfolioId(event.target.value);
          }}
        />
        <TextField
          label={`Capital alloué (${backtest.currency})`}
          inputMode="decimal"
          value={capital}
          onChange={(event) => {
            setCapital(event.target.value);
          }}
        />
      </div>
      <div>
        <Button
          type="submit"
          variant="secondary"
          disabled={live.isStarting || chosenPortfolioId === ""}
        >
          Faire tourner en direct
        </Button>
      </div>
      {live.problem !== null && (
        <Notice tone="error" title="Stratégie non lancée">
          {live.problem}
        </Notice>
      )}
      {isStarted && (
        <Notice tone="success" title="Stratégie lancée">
          Elle décidera à la prochaine clôture connue, place ouverte. Suivez-la plus bas.
        </Notice>
      )}
    </form>
  );
}
