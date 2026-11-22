import { zodResolver } from "@hookform/resolvers/zod";
import { Blocks, Library, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { type FieldErrors, useFieldArray, useForm, useWatch } from "react-hook-form";

import { formatDate } from "@/shared/i18n/format";
import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { CollapsibleSection } from "@/shared/ui/CollapsibleSection";
import { DataBadge } from "@/shared/ui/DataBadge";
import { Notice } from "@/shared/ui/Notice";
import { SidePanel } from "@/shared/ui/SidePanel";
import { TextField } from "@/shared/ui/TextField";

import { useHistoryRange } from "../hooks/useHistoryRange";
import {
  backtestSchema,
  type BacktestValues,
  type BuiltChoice,
  choiceOf,
  defaultChoices,
  defaultPeriod,
  defaultValues,
  MAX_STRATEGIES,
  strategyKeyOf,
} from "../utils/backtest-form";
import { BACKTEST_PRESETS, type BacktestPreset } from "../utils/backtest-presets";
import { BuiltStrategy } from "./BuiltStrategy";
import { ChosenStrategy } from "./ChosenStrategy";
import { InstrumentChoice } from "./InstrumentChoice";
import { StrategyBuilder } from "./StrategyBuilder";
import { StrategyLibrary } from "./StrategyLibrary";
import { BACKTEST_MIN_SESSIONS, historyShortfall } from "../utils/instrument-filter";

interface BacktestSetupFormProps {
  templates: StrategyTemplateResponse[];
  initialSymbol: string;
  onSubmit: (values: BacktestValues) => void;
  isStarting: boolean;
  /** Refus du serveur, expliqué (période hors de l'historique, paramètre hors bornes…). */
  problem: string | null;
}

type Section = "strategies" | "instrument" | "capital" | "protections";

/** La section de chaque champ : une erreur rouvre la section qui la porte. */
const SECTION_OF_FIELD: Record<keyof BacktestValues, Section> = {
  strategies: "strategies",
  symbol: "instrument",
  firstDay: "instrument",
  lastDay: "instrument",
  initialCapital: "capital",
  stopLoss: "protections",
  takeProfit: "protections",
};

function protectionSummary(stopLoss: string, takeProfit: string): string {
  const parts = [
    ...(stopLoss.trim() === "" ? [] : [`stop-loss ${stopLoss.trim()} %`]),
    ...(takeProfit.trim() === "" ? [] : [`take-profit ${takeProfit.trim()} %`]),
  ];
  return parts.length === 0 ? "Aucune protection commune" : parts.join(" · ");
}

/**
 * Le backtest à lancer (ANA-03 à ANA-05 ; B3, ADR-022 D14), en quatre sections repliables : les
 * stratégies (de 1 à 6, de la bibliothèque, ouverte dans un tiroir, ou construites sans code) ;
 * l'instrument et la période (dans son historique) ; le capital et les frais ; les protections
 * communes. Des préréglages remplissent tout d'un clic ; le bouton « Lancer » reste visible en bas.
 * Les colonnes suivent la largeur du formulaire, pas celle de l'écran (EXT-232) : étroit dans la
 * colonne des réglages, il garde ses deux colonnes quand il a la place.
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
  const [symbol, firstDay, lastDay, capital, stopLoss, takeProfit] = useWatch({
    control: form.control,
    name: ["symbol", "firstDay", "lastDay", "initialCapital", "stopLoss", "takeProfit"],
  });
  const choices = useWatch({ control: form.control, name: "strategies" });
  const { range, isLoading: isRangeLoading } = useHistoryRange(symbol);
  const { setValue } = form;
  // La stratégie construite ouverte dans le constructeur : une nouvelle (rang null) ou une à modifier
  const [editing, setEditing] = useState<{
    rank: number | null;
    choice: BuiltChoice | null;
  } | null>(null);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Set<Section>>(
    () => new Set(["strategies", "instrument", "capital", "protections"]),
  );
  const isFull = strategies.fields.length >= MAX_STRATEGIES;
  const shortfall =
    range === null ? null : historyShortfall(range, BACKTEST_MIN_SESSIONS, "un backtest");

  // Un nouvel instrument : sa période par défaut, dans son propre historique
  useEffect(() => {
    if (range !== null) {
      const period = defaultPeriod(range);
      setValue("firstDay", period.firstDay);
      setValue("lastDay", period.lastDay);
    }
  }, [range, setValue]);

  function toggle(section: Section, isOpen: boolean) {
    setOpenSections((current) => {
      const next = new Set(current);
      if (isOpen) {
        next.add(section);
      } else {
        next.delete(section);
      }
      return next;
    });
  }

  function applyPreset(preset: BacktestPreset) {
    strategies.replace(
      preset.templateIds.flatMap((id) => {
        const template = templates.find((candidate) => candidate.id === id);
        return template === undefined ? [] : [choiceOf(template)];
      }),
    );
    if (range !== null) {
      const period = defaultPeriod(range, preset.years);
      setValue("firstDay", period.firstDay);
      setValue("lastDay", period.lastDay);
    }
    setValue("stopLoss", preset.stopLoss);
    setValue("takeProfit", preset.takeProfit);
  }

  /** Une erreur dans une section repliée : la section se rouvre, l'erreur se voit. */
  function openSectionsWithErrors(errors: FieldErrors<BacktestValues>) {
    const withErrors = (Object.keys(errors) as (keyof BacktestValues)[]).map(
      (field) => SECTION_OF_FIELD[field],
    );
    setOpenSections((current) => new Set([...current, ...withErrors]));
  }

  const errors = form.formState.errors;
  const strategyNames = choices
    .map((choice) =>
      choice.source === "built"
        ? choice.name
        : (templates.find((template) => template.id === choice.templateId)?.name ?? ""),
    )
    .filter((name) => name !== "");
  const periodText =
    firstDay === "" || lastDay === ""
      ? "période à choisir"
      : `du ${formatDate(firstDay)} au ${formatDate(lastDay)}`;
  return (
    <form
      noValidate
      onSubmit={(event) => void form.handleSubmit(onSubmit, openSectionsWithErrors)(event)}
      className="@container flex flex-col gap-5"
    >
      <div role="group" aria-label="Préréglages" className="flex flex-col gap-2">
        <p className="text-sm font-medium text-text">Préréglages</p>
        <ul className="grid grid-cols-1 gap-2 @2xl:grid-cols-3">
          {BACKTEST_PRESETS.map((preset) => (
            <li key={preset.id}>
              <button
                type="button"
                onClick={() => {
                  applyPreset(preset);
                }}
                className="flex h-full w-full flex-col items-start gap-1 rounded-card border border-border p-3 text-left hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="font-medium text-text">{preset.label}</span>
                <span className="text-sm text-text-muted">{preset.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-1 gap-5 @4xl:grid-cols-2 @4xl:items-start">
        <CollapsibleSection
          step={1}
          title="Stratégies"
          summary={`${String(strategies.fields.length)} sur ${String(MAX_STRATEGIES)} : ${strategyNames.join(", ")}`}
          isOpen={openSections.has("strategies")}
          onOpenChange={(isOpen) => {
            toggle("strategies", isOpen);
          }}
        >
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
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon={<Library size={16} aria-hidden="true" />}
              onClick={() => {
                setIsLibraryOpen(true);
              }}
            >
              Bibliothèque
            </Button>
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
        </CollapsibleSection>
        <div className="flex flex-col gap-5">
          <CollapsibleSection
            step={2}
            title="Instrument et période"
            summary={`${symbol} · ${periodText}`}
            isOpen={openSections.has("instrument")}
            onOpenChange={(isOpen) => {
              toggle("instrument", isOpen);
            }}
          >
            <InstrumentChoice
              symbol={symbol}
              onChoose={(chosen) => {
                setValue("symbol", chosen, { shouldValidate: true });
              }}
              error={errors.symbol?.message}
              warning={shortfall}
            />
            {range !== null && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
                Historique du {formatDate(range.firstDay)} au {formatDate(range.lastDay)}
                <DataBadge kind={range.isSynthetic ? "synthetic" : "historical"} />
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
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
          </CollapsibleSection>
          <CollapsibleSection
            step={3}
            title="Capital et frais"
            summary={`${capital} de capital · frais du modèle d'exécution`}
            isOpen={openSections.has("capital")}
            onOpenChange={(isOpen) => {
              toggle("capital", isOpen);
            }}
          >
            <TextField
              label="Capital de départ"
              glossaryCode="initial-capital"
              inputMode="decimal"
              hint="Dans la devise de cotation de l'instrument, de 100 à 100 000 000."
              error={errors.initialCapital?.message}
              {...form.register("initialCapital")}
            />
            <p className="text-sm text-text-muted">
              Les frais ne se règlent pas ici : chaque ordre du backtest paie la fourchette, les
              frais de courtage et le glissement du modèle d'exécution, les mêmes que vos vrais
              ordres.
            </p>
          </CollapsibleSection>
          <CollapsibleSection
            step={4}
            title="Protections"
            summary={protectionSummary(stopLoss, takeProfit)}
            isOpen={openSections.has("protections")}
            onOpenChange={(isOpen) => {
              toggle("protections", isOpen);
            }}
          >
            <p className="text-sm text-text-muted">
              Facultatives : appliquées à chaque stratégie qui n'a pas les siennes, sauf la
              référence achat-conservation, qui reste une référence pure.
            </p>
            <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
              <TextField
                label="Stop-loss (%)"
                glossaryCode="stop-loss"
                inputMode="decimal"
                hint="Vendre si le cours clôture ce pourcentage sous le prix d'entrée : de 0,5 à 90."
                error={errors.stopLoss?.message}
                {...form.register("stopLoss")}
              />
              <TextField
                label="Take-profit (%)"
                glossaryCode="take-profit"
                inputMode="decimal"
                hint="Vendre si le cours clôture ce pourcentage au-dessus : de 0,5 à 90."
                error={errors.takeProfit?.message}
                {...form.register("takeProfit")}
              />
            </div>
          </CollapsibleSection>
        </div>
      </div>
      {/* Le catalogue dans un tiroir (EXT-232) : la colonne des réglages reste courte */}
      <SidePanel
        open={isLibraryOpen}
        onOpenChange={setIsLibraryOpen}
        title="Bibliothèque de stratégies"
        description={`${String(strategies.fields.length)} sur ${String(MAX_STRATEGIES)} stratégies choisies`}
      >
        <StrategyLibrary
          templates={templates}
          isFull={isFull}
          chosenKeys={choices.map(strategyKeyOf)}
          onAdd={(template) => {
            strategies.append(choiceOf(template));
          }}
        />
      </SidePanel>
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
      {problem !== null && (
        <Notice tone="error" title="Backtest refusé">
          {problem}
        </Notice>
      )}
      {/* Toujours visible : le bouton reste en bas de l'écran pendant qu'on remplit le formulaire */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-1/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <p className="text-sm text-text-muted">
          {String(strategies.fields.length)}{" "}
          {strategies.fields.length > 1 ? "stratégies" : "stratégie"} · {symbol} · {periodText}
        </p>
        <Button
          type="submit"
          icon={<Play size={16} aria-hidden="true" />}
          disabled={isStarting || shortfall !== null}
        >
          {isStarting ? "Lancement…" : "Lancer le backtest"}
        </Button>
      </div>
    </form>
  );
}
