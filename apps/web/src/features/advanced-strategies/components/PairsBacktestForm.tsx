import { useState } from "react";

import { InstrumentChoice } from "@/features/strategies/components/InstrumentChoice";
import { formatNumber } from "@/shared/i18n/format";
import type { PairsBacktestCreateRequest } from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { RangeField } from "@/shared/ui/RangeField";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TextField } from "@/shared/ui/TextField";

/**
 * À l'ouverture : l'or et l'argent, deux métaux aux historiques réels qui bougent ensemble
 * (corrélation de 0,83 sur un an, mesurée le 03/11/2026 par le laboratoire de la couverture).
 */
const DEFAULT_CAPITAL = "10000";
const DEFAULT_REQUEST: PairsBacktestCreateRequest = {
  symbolA: "GC",
  symbolB: "SI",
  years: 2,
  formationDays: 120,
  entryZ: 2,
  exitZ: 0.5,
  stopZ: 4,
  initialCapital: DEFAULT_CAPITAL,
};
const YEAR_CHOICES = ["1", "2", "3", "5"] as const;
const FORMATION = { min: 60, max: 250, step: 10 };
const ENTRY = { min: 1, max: 3, step: 0.1 };
const EXIT = { min: 0, max: 1, step: 0.1 };
const STOP = { min: 2.5, max: 6, step: 0.5 };
const MIN_CAPITAL = 100;
const MAX_CAPITAL = 100_000_000;
const AMOUNT_PATTERN = /^\d+([.,]\d{1,2})?$/;

function capitalOf(text: string): string | null {
  const compact = text.replace(/\s/g, "");
  if (!AMOUNT_PATTERN.test(compact)) {
    return null;
  }
  const value = compact.replace(",", ".");
  return Number(value) >= MIN_CAPITAL && Number(value) <= MAX_CAPITAL ? value : null;
}

function sigmas(value: number): string {
  return `${formatNumber(value, 1)} écart${value >= 2 ? "s" : ""}-type${value >= 2 ? "s" : ""}`;
}

interface PairsBacktestFormProps {
  onSubmit: (request: PairsBacktestCreateRequest) => void;
  isStarting: boolean;
  problem: string | null;
}

/**
 * Réglages d'un backtest de paires (FOR-04) : les deux instruments, la période de trading, les
 * séances de formation et les seuils de l'écart réduit ; le serveur vérifie tout au lancement.
 */
export function PairsBacktestForm({ onSubmit, isStarting, problem }: PairsBacktestFormProps) {
  const [request, setRequest] = useState(DEFAULT_REQUEST);
  const [capitalText, setCapitalText] = useState(DEFAULT_CAPITAL);
  const capital = capitalOf(capitalText);
  const entryZ = request.entryZ ?? ENTRY.min;
  const exitZ = request.exitZ ?? EXIT.min;
  const stopZ = request.stopZ ?? STOP.max;
  const thresholdsProblem =
    exitZ >= entryZ
      ? "Le seuil de sortie doit rester sous le seuil d'entrée."
      : stopZ <= entryZ
        ? "Le seuil d'arrêt doit rester au-dessus du seuil d'entrée."
        : null;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (capital !== null && thresholdsProblem === null) {
          onSubmit({ ...request, initialCapital: capital });
        }
      }}
    >
      <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <InstrumentChoice
            symbol={request.symbolA}
            onChoose={(symbolA) => {
              setRequest({ ...request, symbolA });
            }}
            label="Instrument A"
            searchTitle="Choisir l'instrument A de la paire"
          />
          <InstrumentChoice
            symbol={request.symbolB}
            onChoose={(symbolB) => {
              setRequest({ ...request, symbolB });
            }}
            label="Instrument B"
            searchTitle="Choisir l'instrument B de la paire"
          />
          <SegmentedControl
            label="Période de trading, jusqu'à la dernière séance"
            value={String(request.years ?? 2)}
            options={YEAR_CHOICES.map((years) => ({
              value: years,
              label: years === "1" ? "1 an" : `${years} ans`,
            }))}
            onChange={(years) => {
              setRequest({ ...request, years: Number(years) });
            }}
          />
          <TextField
            label="Capital de départ"
            inputMode="decimal"
            value={capitalText}
            hint="Dans la devise commune des deux instruments."
            error={
              capital === null ? "Un montant de 100 à 100 000 000, au centime près." : undefined
            }
            onChange={(event) => {
              setCapitalText(event.target.value);
            }}
          />
        </div>
        <div className="flex flex-col gap-5">
          <RangeField
            label="Séances de formation"
            {...FORMATION}
            value={request.formationDays ?? FORMATION.min}
            valueText={`${formatNumber(request.formationDays ?? FORMATION.min, 0)} séances`}
            description="Elles estiment bêta, la moyenne et l'écart-type de l'écart, avant tout ordre."
            onChange={(formationDays) => {
              setRequest({ ...request, formationDays });
            }}
          />
          <RangeField
            label="Seuil d'entrée"
            {...ENTRY}
            value={entryZ}
            valueText={sigmas(entryZ)}
            onChange={(value) => {
              setRequest({ ...request, entryZ: Math.round(value * 10) / 10 });
            }}
          />
          <RangeField
            label="Seuil de sortie"
            {...EXIT}
            value={exitZ}
            valueText={sigmas(exitZ)}
            onChange={(value) => {
              setRequest({ ...request, exitZ: Math.round(value * 10) / 10 });
            }}
          />
          <RangeField
            label="Seuil d'arrêt"
            {...STOP}
            value={stopZ}
            valueText={sigmas(stopZ)}
            description="Au-delà, l'écart s'emballe : le lien semble rompu, la position est fermée."
            onChange={(value) => {
              setRequest({ ...request, stopZ: value });
            }}
          />
        </div>
      </div>
      {thresholdsProblem !== null && (
        <p className="text-sm text-loss-text" role="alert">
          {thresholdsProblem}
        </p>
      )}
      {problem !== null && (
        <Notice tone="warning" title="Backtest refusé">
          {problem}
        </Notice>
      )}
      <div>
        <Button
          type="submit"
          disabled={isStarting || capital === null || thresholdsProblem !== null}
        >
          {isStarting ? "Lancement…" : "Lancer le backtest de paires"}
        </Button>
      </div>
    </form>
  );
}
