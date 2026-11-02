import { type InstrumentSummary, NewsPeriod } from "@/shared/lib/api/generated/market-engine";
import { ActiveFilterChips } from "@/shared/ui/ActiveFilterChips";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { TextField } from "@/shared/ui/TextField";

import { useNewsFilterChoices } from "../hooks/useNews";
import {
  NEWS_PERIOD_LABELS,
  NO_NEWS_FILTER,
  type NewsFilterValues,
  newsChips,
  toNewsPeriod,
} from "../utils/news";
import { NewsFiltersDialog } from "./NewsFiltersDialog";

/** « Toutes dates » : la valeur vide, aucun filtre de période. */
const ANY_PERIOD = "ALL";
const PERIOD_ACCESSIBLE_NAMES: Record<NewsPeriod, string> = {
  DAY: "Dernières 24 heures",
  WEEK: "7 derniers jours",
  MONTH: "30 derniers jours",
};
const PERIOD_OPTIONS = [
  { value: ANY_PERIOD, label: "Toutes dates" },
  ...Object.values(NewsPeriod).map((period) => ({
    value: period,
    label: NEWS_PERIOD_LABELS[period],
    accessibleName: PERIOD_ACCESSIBLE_NAMES[period],
  })),
];

interface NewsFiltersProps {
  filters: NewsFilterValues;
  onChange: (filters: NewsFilterValues) => void;
  /** Instruments proposés dans le filtre « Instruments ». */
  instruments: InstrumentSummary[];
  /** Nombre de titres affichés avec ces filtres (null pendant la lecture). */
  articleCount: number | null;
}

/**
 * Filtres du fil d'actualités (ADR-011 ; refonte 2 ADR-022 D10 ; B3 ADR-022 D14) : la recherche
 * dans les titres et la période restent à portée de main ; source, langue, classe d'actifs et
 * instruments sont dans la fenêtre « Filtres », qui dit combien sont choisis. Les filtres actifs
 * sont des pastilles au-dessus du fil.
 */
export function NewsFilters({ filters, onChange, instruments, articleCount }: NewsFiltersProps) {
  const choices = useNewsFilterChoices();
  const chips = newsChips(
    filters,
    (code) => choices.sources.find((source) => source.code === code)?.name ?? code,
    (symbol) => {
      const instrument = instruments.find((item) => item.symbol === symbol);
      return instrument === undefined ? symbol : `${instrument.name} (${symbol})`;
    },
  );
  return (
    <div role="group" aria-label="Filtrer les actualités" className="mb-4 flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end lg:w-[28rem]">
          <TextField
            label="Chercher dans les titres"
            type="search"
            value={filters.title}
            onChange={(event) => {
              onChange({ ...filters, title: event.target.value });
            }}
            placeholder="BCE, inflation, pétrole…"
            maxLength={80}
            className="min-w-0 flex-1"
          />
          <NewsFiltersDialog
            filters={filters}
            onChange={onChange}
            sources={choices.sources}
            languages={choices.languages}
            instruments={instruments}
            articleCount={articleCount}
          />
        </div>
        <SegmentedControl
          label="Période des titres"
          value={filters.period === "" ? ANY_PERIOD : filters.period}
          options={PERIOD_OPTIONS}
          onChange={(value) => {
            onChange({ ...filters, period: toNewsPeriod(value) });
          }}
        />
      </div>
      <ActiveFilterChips
        label="Filtres actifs du fil"
        filters={chips.map((chip) => ({
          key: chip.key,
          label: chip.label,
          onRemove: () => {
            onChange(chip.without);
          },
        }))}
        onClearAll={() => {
          onChange(NO_NEWS_FILTER);
        }}
      />
    </div>
  );
}
