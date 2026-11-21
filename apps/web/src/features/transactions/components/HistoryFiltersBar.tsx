import { useState } from "react";

import { portfolioOptionLabel } from "@/features/portfolios/utils/portfolio-label";
import { ORDER_TYPE_LABELS, SIDE_LABELS } from "@/features/trading/utils/labels";
import type {
  ListExecutionsOrderType,
  ListExecutionsSide,
  PortfolioResponse,
} from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { type HistoryFilters, NO_FILTERS, periodProblem } from "../utils/history-view";

interface HistoryFiltersBarProps {
  filters: HistoryFilters;
  portfolios: PortfolioResponse[];
  onApply: (filters: HistoryFilters) => void;
}

/**
 * Filtres de l'historique (TRD-05) : portefeuille, période, instrument, sens, type d'ordre ; sur
 * une seule ligne avec leurs deux boutons dès 1 536 px, les boutons dessous avant : à 1 440 px, une
 * seule ligne coupait les choix (« Tous mes port… ») (EXT-229).
 */
export function HistoryFiltersBar({ filters, portfolios, onApply }: HistoryFiltersBarProps) {
  const [draft, setDraft] = useState<HistoryFilters>(filters);
  const problem = periodProblem(draft);
  return (
    <form
      role="search"
      aria-label="Filtrer l'historique des transactions"
      onSubmit={(event) => {
        event.preventDefault();
        if (problem === null) {
          onApply({ ...draft, symbol: draft.symbol.trim().toUpperCase() });
        }
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[2fr_1fr_1fr_1fr_1fr_1fr] xl:items-end 2xl:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_1fr_auto]"
    >
      <SelectField
        label="Portefeuille"
        value={draft.portfolioId}
        onChange={(event) => {
          setDraft({ ...draft, portfolioId: event.target.value });
        }}
        options={[
          { value: "", label: "Tous mes portefeuilles" },
          ...portfolios.map((portfolio) => ({
            value: portfolio.id,
            label: portfolioOptionLabel(portfolio),
          })),
        ]}
      />
      <TextField
        label="Du"
        type="date"
        value={draft.from}
        onChange={(event) => {
          setDraft({ ...draft, from: event.target.value });
        }}
      />
      <TextField
        label="Au"
        type="date"
        value={draft.to}
        error={problem ?? undefined}
        onChange={(event) => {
          setDraft({ ...draft, to: event.target.value });
        }}
      />
      <TextField
        label="Instrument"
        placeholder="AAPL"
        value={draft.symbol}
        onChange={(event) => {
          setDraft({ ...draft, symbol: event.target.value });
        }}
      />
      <SelectField
        label="Sens"
        value={draft.side}
        onChange={(event) => {
          setDraft({ ...draft, side: event.target.value as ListExecutionsSide | "" });
        }}
        options={[
          { value: "", label: "Achats et ventes" },
          ...(["BUY", "SELL"] as const).map((side) => ({ value: side, label: SIDE_LABELS[side] })),
        ]}
      />
      <SelectField
        label="Type d'ordre"
        value={draft.orderType}
        onChange={(event) => {
          setDraft({ ...draft, orderType: event.target.value as ListExecutionsOrderType | "" });
        }}
        options={[
          { value: "", label: "Tous les types" },
          ...(["MARKET", "LIMIT", "STOP", "STOP_LIMIT"] as const).map((type) => ({
            value: type,
            label: ORDER_TYPE_LABELS[type],
          })),
        ]}
      />
      <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3 xl:col-span-6 2xl:col-span-1 2xl:flex-nowrap">
        <Button type="submit" disabled={problem !== null}>
          Filtrer
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setDraft(NO_FILTERS);
            onApply(NO_FILTERS);
          }}
        >
          Effacer les filtres
        </Button>
      </div>
    </form>
  );
}
