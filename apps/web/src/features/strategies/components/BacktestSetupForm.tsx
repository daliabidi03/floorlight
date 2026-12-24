import { zodResolver } from "@hookform/resolvers/zod";
import { Blocks, ChevronRight, Library, Play } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Controller, type FieldErrors, useFieldArray, useForm, useWatch } from "react-hook-form";

import { formatDate, formatPlainNumber } from "@/shared/i18n/format";
import type { StrategyTemplateResponse } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { CardHint } from "@/shared/ui/CardHint";
import { CollapsibleSection } from "@/shared/ui/CollapsibleSection";
import { DataBadge } from "@/shared/ui/DataBadge";
import { DateField } from "@/shared/ui/DateField";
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

type Section = "instrument" | "strategies" | "parameters" | "risk";

/** La section de chaque champ : une erreur rouvre la section qui la porte. */
const SECTION_OF_FIELD: Record<keyof BacktestValues, Section> = {
  strategies: "strategies",
  symbol: "instrument",
  firstDay: "parameters",
  lastDay: "parameters",
  initialCapital: "parameters",
  stopLoss: "risk",
  takeProfit: "risk",
};

function protectionSummary(stopLoss: string, takeProfit: string): string {
  const parts = [
    ...(stopLoss.trim() === "" ? [] : [`stop-loss ${stopLoss.trim()} %`]),
    ...(takeProfit.trim() === "" ? [] : [`take-profit ${takeProfit.trim()} %`]),
  ];
  return parts.length === 0 ? "Aucune protection commune" : parts.join(" · ");
}

/**
 * Le backtest à lancer (ANA-03 à ANA-05 ; B3, ADR-022 D14), en quatre sections repliables, dans
 * l'ordre de la référence (EXT-236-R2, image 1) : l'instrument ; les stratégies (de 1 à 6, de la
 * bibliothèque, ouverte dans un tiroir, ou construites sans code) ; les paramètres du backtest
 * (période dans l'historique, capital, frais) ; la gestion du risque (protections communes). Des
 * préréglages, en pastilles, remplissent tout d'un clic ; le bouton « Lancer » reste visible en bas.
 * Les colonnes suivent la largeur du formulaire, pas celle de l'écran (EXT-232) : étroit dans la
 * colonne des réglages, il garde ses deux colonnes quand il a la place.
 */
/** Une ligne d'ajout de la section des stratégies : icône, libellé, chevron (image 1). */
function AddRow({
  icon,
  label,
  disabled = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-10 w-full items-center gap-3 px-1 text-left text-sm text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-text-faint"
    >
      <span className="shrink-0 text-text-muted">{icon}</span>
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-text-muted" />
    </button>
  );
}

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
    // L'instrument ouvert ; les autres sections ont une valeur de départ, dite dans leur résumé
    // (EXT-246 : la liste dépliée faisait une colonne deux fois plus haute que sa voisine)
    () => new Set(["instrument"]),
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
      {/* Les préréglages en rangées serrées, leur description sur deux lignes au plus (critique
          du 23/11/2026 : en pastilles, ils perdaient leur description) */}
      <div role="group" aria-label="Préréglages" className="flex flex-col gap-2">
        <p className="text-xs font-medium text-text-muted">Partir d'un préréglage</p>
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-field border border-border">
          {BACKTEST_PRESETS.map((preset) => (
            <li key={preset.id}>
              <button
                type="button"
                title={preset.description}
                onClick={() => {
                  applyPreset(preset);
                }}
                className="flex w-full min-w-0 flex-col items-start px-3 py-1.5 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                <span className="text-sm font-medium text-text">{preset.label}</span>
                <span className="line-clamp-2 text-xs text-text-muted">{preset.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col">
        <CollapsibleSection
          step={1}
          title="Instrument"
          summary={symbol}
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
            <p className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
              Historique du {formatDate(range.firstDay)} au {formatDate(range.lastDay)}
              <DataBadge kind={range.isSynthetic ? "synthetic" : "historical"} />
            </p>
          )}
        </CollapsibleSection>
        <CollapsibleSection
          step={2}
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
          {/* Ajouter : le catalogue et le constructeur en lignes à chevron, comme la référence */}
          <div className="flex flex-col divide-y divide-border border-y border-border">
            <AddRow
              icon={<Library size={16} aria-hidden="true" />}
              label="Bibliothèque"
              onClick={() => {
                setIsLibraryOpen(true);
              }}
            />
            <AddRow
              icon={<Blocks size={16} aria-hidden="true" />}
              label="Construire une stratégie"
              disabled={isFull}
              onClick={() => {
                setEditing({ rank: null, choice: null });
              }}
            />
          </div>
        </CollapsibleSection>
        <CollapsibleSection
          step={3}
          title="Paramètres du backtest"
          // « 10 000 de capital », jamais « 10000 » : le chiffre au format français (EXT-241, V-36)
          summary={`${periodText} · ${Number.isFinite(Number(capital)) ? formatPlainNumber(capital) : capital} de capital`}
          isOpen={openSections.has("parameters")}
          onOpenChange={(isOpen) => {
            toggle("parameters", isOpen);
          }}
        >
          <div className="grid grid-cols-1 gap-4 @sm:grid-cols-2">
            <Controller
              control={form.control}
              name="firstDay"
              render={({ field }) => (
                <DateField
                  label="Début"
                  min={range?.firstDay}
                  max={range?.lastDay}
                  disabled={isRangeLoading}
                  error={errors.firstDay?.message}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
            <Controller
              control={form.control}
              name="lastDay"
              render={({ field }) => (
                <DateField
                  label="Fin"
                  min={range?.firstDay}
                  max={range?.lastDay}
                  disabled={isRangeLoading}
                  error={errors.lastDay?.message}
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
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
          {/* Le modèle d'exécution en une ligne, son explication derrière ⓘ (ADR-104 D7) */}
          <p className="flex items-center gap-1 text-sm text-text">
            Frais : fourchette, courtage et glissement du modèle d'exécution
            <CardHint
              title="Modèle d'exécution"
              text="Les frais ne se règlent pas ici : chaque ordre du backtest paie la fourchette, les frais de courtage et le glissement du modèle d'exécution, les mêmes que vos vrais ordres."
            />
          </p>
        </CollapsibleSection>
        <CollapsibleSection
          step={4}
          title="Gestion du risque"
          summary={protectionSummary(stopLoss, takeProfit)}
          isOpen={openSections.has("risk")}
          onOpenChange={(isOpen) => {
            toggle("risk", isOpen);
          }}
        >
          <p className="text-sm text-text-muted">
            Facultatives : appliquées à chaque stratégie qui n'a pas les siennes, sauf la référence
            achat-conservation, qui reste une référence pure.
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
      {/* Dès 1 024 px, le bouton reste en bas du cadre des réglages pendant qu'on le remplit ; sur un
          écran étroit, il suit le formulaire : collé, il recouvrait les préréglages (critique du
          23/11/2026). Marges du panneau (20 px) reprises de part et d'autre */}
      {/* Collé en bas du cadre, une ombre dit que le formulaire continue dessous */}
      <div className="-mx-(--panel-padding,1.25rem) flex flex-col gap-2 border-t border-border bg-surface-1 px-(--panel-padding,1.25rem) py-3 lg:sticky lg:bottom-0 lg:z-10 lg:bg-surface-1/95 lg:shadow-[0_-10px_14px_-10px_rgb(0_0_0/0.12)] lg:backdrop-blur">
        <p className="text-xs text-text-muted">
          {String(strategies.fields.length)}{" "}
          {strategies.fields.length > 1 ? "stratégies" : "stratégie"} · {symbol} · {periodText}
        </p>
        {/* L'action de la colonne, sur toute sa largeur (image 1) */}
        <Button
          type="submit"
          icon={<Play size={16} aria-hidden="true" />}
          disabled={isStarting || shortfall !== null}
          className="w-full justify-center whitespace-nowrap"
        >
          {isStarting ? "Lancement…" : "Lancer le backtest"}
        </Button>
      </div>
    </form>
  );
}
