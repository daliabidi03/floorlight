import { zodResolver } from "@hookform/resolvers/zod";
import { Blocks, Play } from "lucide-react";
import { useEffect, useState } from "react";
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
  type BuiltChoice,
  choiceOf,
  defaultChoices,
  defaultPeriod,
  defaultValues,
  MAX_STRATEGIES,
} from "../utils/backtest-form";
import { BuiltStrategy } from "./BuiltStrategy";
import { ChosenStrategy } from "./ChosenStrategy";
import { InstrumentChoice } from "./InstrumentChoice";
import { StrategyBuilder } from "./StrategyBuilder";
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
 * capital, et de 1 à 6 stratégies, de la bibliothèque (avec leurs paramètres) ou construites sans
 * code. Quatre sont proposées d'emblée, la référence (achat-conservation) en premier.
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
  // La stratégie construite ouverte dans le constructeur : une nouvelle (rang null) ou une à modifier
  const [editing, setEditing] = useState<{
    rank: number | null;
    choice: BuiltChoice | null;
  } | null>(null);
  const isFull = strategies.fields.length >= MAX_STRATEGIES;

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
            const choice = choices[rank] ?? field;
            if (choice.source === "built") {
              return (
                <BuiltStrategy
                  key={field.id}
                  rank={rank}
                  choice={choice}
                  canRemove={strategies.fields.length > 1}
                  onEdit={() => {
                    setEditing({ rank, choice });
                  }}
                  onRemove={() => {
                    strategies.remove(rank);
                  }}
                />
              );
            }
            const template = templates.find((candidate) => candidate.id === choice.templateId);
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
          isFull={isFull}
          onAdd={(template) => {
            strategies.append(choiceOf(template));
          }}
        />
        <div>
          <Button
            variant="secondary"
            icon={<Blocks size={16} aria-hidden="true" />}
            disabled={isFull}
            onClick={() => {
              setEditing({ rank: null, choice: null });
            }}
          >
            Construire une stratégie
          </Button>
        </div>
        {editing !== null && (
          <StrategyBuilder
            templates={templates}
            open
            initial={editing.choice}
            onOpenChange={(open) => {
              if (!open) {
                setEditing(null);
              }
            }}
            onSave={(built) => {
              if (editing.rank === null) {
                strategies.append(built);
              } else {
                strategies.update(editing.rank, built);
              }
              setEditing(null);
            }}
          />
        )}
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
