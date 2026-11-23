import { Plus, Trash2 } from "lucide-react";
import { type SyntheticEvent, useEffect, useState } from "react";

import { formatNumber } from "@/shared/i18n/format";
import { Button } from "@/shared/ui/Button";
import { Notice } from "@/shared/ui/Notice";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useModelPortfolioActions } from "../hooks/useModelPortfolios";
import {
  basisPointsToShare,
  percentToBasisPoints,
  totalBasisPoints,
  WHOLE_BASIS_POINTS,
} from "../utils/structuring-text";

const CURRENCIES = [
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
  { value: "TND", label: "TND" },
];
const MIN_LINES = 2;
const MAX_LINES = 20;
const BASIS_POINTS_PER_PERCENT = 100;

/** Une ligne saisie, telle quelle : symbole et part en % (texte). */
export interface DraftShare {
  symbol: string;
  percent: string;
}

interface DraftLine {
  key: number;
  symbol: string;
  percent: string;
}

/**
 * Construire un portefeuille modèle (EXT-145) : un nom, une devise, des instruments et leur part.
 * Le total doit faire 100 % ; le serveur vérifie que chaque symbole est négociable.
 */
export function ModelPortfolioForm({
  onDone,
  onDraftChange,
}: {
  onDone: () => void;
  /** Les lignes saisies, à chaque changement : l'aperçu de la répartition les dessine (EXT-236). */
  onDraftChange?: (lines: DraftShare[]) => void;
}) {
  const actions = useModelPortfolioActions();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [lines, setLines] = useState<DraftLine[]>([
    { key: 1, symbol: "", percent: "" },
    { key: 2, symbol: "", percent: "" },
  ]);
  const total = totalBasisPoints(lines.map((line) => line.percent));
  useEffect(() => {
    onDraftChange?.(lines.map((line) => ({ symbol: line.symbol, percent: line.percent })));
  }, [lines, onDraftChange]);
  const isWhole = total === WHOLE_BASIS_POINTS;

  const update = (key: number, change: Partial<DraftLine>) => {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...change } : line)),
    );
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!isWhole) {
      return;
    }
    actions.create(
      {
        name,
        description,
        referenceCurrency: currency,
        lines: lines.map((line) => ({
          symbol: line.symbol.trim().toUpperCase(),
          weight: basisPointsToShare(percentToBasisPoints(line.percent) ?? 0),
        })),
      },
      onDone,
    );
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <TextField
        label="Nom"
        value={name}
        required
        minLength={3}
        maxLength={80}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <TextField
        label="Description"
        hint="Facultative, 300 caractères au plus."
        value={description}
        maxLength={300}
        onChange={(event) => {
          setDescription(event.target.value);
        }}
      />
      <SelectField
        label="Devise de référence"
        options={CURRENCIES}
        value={currency}
        onChange={(event) => {
          setCurrency(event.target.value);
        }}
      />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium text-text">Instruments et parts</legend>
        {lines.map((line, index) => (
          <div key={line.key} className="grid grid-cols-[1fr_7rem_auto] items-end gap-2">
            <TextField
              label={`Symbole ${String(index + 1)}`}
              placeholder="ex. AAPL"
              value={line.symbol}
              autoCapitalize="characters"
              maxLength={20}
              onChange={(event) => {
                update(line.key, { symbol: event.target.value });
              }}
            />
            <TextField
              label={`Part ${String(index + 1)} (%)`}
              inputMode="decimal"
              value={line.percent}
              onChange={(event) => {
                update(line.key, { percent: event.target.value });
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Retirer la ligne ${String(index + 1)}`}
              disabled={lines.length <= MIN_LINES}
              onClick={() => {
                setLines((current) => current.filter((item) => item.key !== line.key));
              }}
              icon={<Trash2 size={16} aria-hidden="true" />}
            />
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={lines.length >= MAX_LINES}
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => {
              setLines((current) => [
                ...current,
                { key: Math.max(...current.map((item) => item.key)) + 1, symbol: "", percent: "" },
              ]);
            }}
          >
            Ajouter un instrument
          </Button>
          <p
            role="status"
            className={isWhole ? "text-sm text-gain-text" : "text-sm text-text-muted"}
          >
            Total :{" "}
            {total === null ? "—" : `${formatNumber(total / BASIS_POINTS_PER_PERCENT, 2)} %`}
            {total !== null && !isWhole ? " sur 100 %" : ""}
          </p>
        </div>
      </fieldset>
      {actions.createProblem !== null && (
        <Notice tone="error" title="Modèle refusé">
          {actions.createProblem.detail}
        </Notice>
      )}
      <Button type="submit" disabled={!isWhole || actions.isCreating}>
        Construire le modèle
      </Button>
    </form>
  );
}
