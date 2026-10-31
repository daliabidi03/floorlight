import { zodResolver } from "@hookform/resolvers/zod";
import { Play } from "lucide-react";
import { useEffect } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { formatDate } from "@/shared/i18n/format";
import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Notice } from "@/shared/ui/Notice";
import { TextField } from "@/shared/ui/TextField";

import { useHistoryRange } from "../hooks/useHistoryRange";
import {
  type BacktestValues,
  backtestSchema,
  choiceOf,
  defaultChoices,
  defaultPeriod,
  defaultValues,
  MAX_STRATEGIES,
} from "../utils/backtest-form";
import { ChosenStrategy } from "./ChosenStrategy";
import { InstrumentChoice } from "./InstrumentChoice";
import { StrategyLibrary } from "./StrategyLibrary";

interface BacktestSetupFormProps {
  templates: StrategyTemplateResponse[];
  initialSymbol: string;
  onSubmit: (values: BacktestValues) => void;
  isStarting: boolean;
  /** Refus du serveur, expliqué (période hors de l'historique, paramètre hors bornes…). */
  problem: string | null;
}

/**
 * Le backtest à lancer (ANA-03 à ANA-05) : l'instrument, la période (dans son historique), le
 * capital, et de 1 à 6 stratégies de la bibliothèque, chacune avec ses paramètres. Quatre sont
 * proposées d'emblée, la référence (achat-conservation) en premier.
 */
export function BacktestSetupForm({
  templates,
  initialSymbol,
  onSubmit,
  isStarting,
  problem,
}: BacktestSetupFormProps) {
  const form = useForm<BacktestValues>({
    resolver: zodResolver(backtestSchema),
    defaultValues: { ...defaultValues(initialSymbol), strategies: defaultChoices(templates) },
  });
  const strategies = useFieldArray({ control: form.control, name: "strategies" });
  const symbol = useWatch({ control: form.control, name: "symbol" });
  const choices = useWatch({ control: form.control, name: "strategies" });
  const { range, isLoading: isRangeLoading } = useHistoryRange(symbol);
  const { setValue } = form;

  // Un nouvel instrument : sa période par défaut, dans son propre historique
  useEffect(() => {
    if (range !== null) {
      const period = defaultPeriod(range);
      setValue("firstDay", period.firstDay);
      setValue("lastDay", period.lastDay);
    }
  }, [range, setValue]);

  const errors = form.formState.errors;
  return (
    <form
      noValidate
      onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      className="flex flex-col gap-5"
    >
      <InstrumentChoice
        symbol={symbol}
        onChoose={(chosen) => {
          setValue("symbol", chosen, { shouldValidate: true });
        }}
        error={errors.symbol?.message}
      />
      {range !== null && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
          Historique du {formatDate(range.firstDay)} au {formatDate(range.lastDay)}
          <DataBadge kind={range.isSynthetic ? "synthetic" : "historical"} />
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          label="Début"
          type="date"
          min={range?.firstDay}
          max={range?.lastDay}
          disabled={isRangeLoading}
          error={errors.firstDay?.message}
          {...form.register("firstDay")}
        />
        <TextField
          label="Fin"
          type="date"
          min={range?.firstDay}
          max={range?.lastDay}
          disabled={isRangeLoading}
          error={errors.lastDay?.message}
          {...form.register("lastDay")}
        />
      </div>
      <TextField
        label="Capital de départ"
        glossaryCode="initial-capital"
        inputMode="decimal"
        hint="Dans la devise de cotation de l'instrument, de 100 à 100 000 000."
        error={errors.initialCapital?.message}
        {...form.register("initialCapital")}
      />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium text-text">
          Stratégies comparées ({String(strategies.fields.length)} sur {String(MAX_STRATEGIES)})
        </legend>
        <ol aria-label="Stratégies choisies" className="flex flex-col gap-3">
          {strategies.fields.map((field, rank) => {
            const template = templates.find((candidate) => candidate.id === field.templateId);
            const choice = choices[rank] ?? field;
            return template === undefined ? null : (
              <ChosenStrategy
                key={field.id}
                rank={rank}
                template={template}
                choice={choice}
                canRemove={strategies.fields.length > 1}
                onRemove={() => {
                  strategies.remove(rank);
                }}
                onChange={(parameters) => {
                  setValue(`strategies.${rank}.parameters`, parameters);
                }}
              />
            );
          })}
        </ol>
        {errors.strategies?.message !== undefined && (
          <p className="text-sm text-loss-text">{errors.strategies.message}</p>
        )}
        <p className="text-sm text-text-muted">Ajouter une stratégie de la bibliothèque :</p>
        <StrategyLibrary
          templates={templates}
          isFull={strategies.fields.length >= MAX_STRATEGIES}
          onAdd={(template) => {
            strategies.append(choiceOf(template));
          }}
        />
      </fieldset>
      {problem !== null && (
        <Notice tone="error" title="Backtest refusé">
          {problem}
        </Notice>
      )}
      <div>
        <Button type="submit" icon={<Play size={16} aria-hidden="true" />} disabled={isStarting}>
          {isStarting ? "Lancement…" : "Lancer le backtest"}
        </Button>
      </div>
    </form>
  );
}
