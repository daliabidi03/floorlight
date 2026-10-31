import { type InstrumentSummary, NewsPeriod } from "@/shared/lib/api/generated/market-engine";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import { useNewsFilterChoices } from "../hooks/useNews";
import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import {
  languageLabel,
  NEWS_PERIOD_LABELS,
  type NewsFilterValues,
  toAssetClass,
  toFeedLanguage,
  toNewsPeriod,
} from "../utils/news";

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
  /** Instruments proposés dans le filtre « Instrument ». */
  instruments: InstrumentSummary[];
}

/**
 * Filtres du fil d'actualités : texte des titres, période, source, langue, classe d'actifs,
 * instrument (ADR-011, refonte 2 ADR-022 D10).
 */
export function NewsFilters({ filters, onChange, instruments }: NewsFiltersProps) {
  const choices = useNewsFilterChoices();
  return (
    <div
      role="group"
      aria-label="Filtrer les actualités"
      className="mb-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <TextField
        label="Chercher dans les titres"
        type="search"
        value={filters.title}
        onChange={(event) => {
          onChange({ ...filters, title: event.target.value });
        }}
        placeholder="BCE, inflation, pétrole…"
        maxLength={80}
        className="sm:col-span-2"
      />
      <div className="sm:col-span-2">
        <SegmentedControl
          label="Période des titres"
          value={filters.period === "" ? ANY_PERIOD : filters.period}
          options={PERIOD_OPTIONS}
          onChange={(value) => {
            onChange({ ...filters, period: toNewsPeriod(value) });
          }}
        />
      </div>
      <SelectField
        label="Source"
        value={filters.source}
        onChange={(event) => {
          onChange({ ...filters, source: event.target.value });
        }}
        options={[
          { value: "", label: "Toutes les sources" },
          ...choices.sources.map((source) => ({ value: source.code, label: source.name })),
        ]}
      />
      <SelectField
        label="Langue"
        value={filters.language}
        onChange={(event) => {
          onChange({ ...filters, language: toFeedLanguage(event.target.value) });
        }}
        options={[
          { value: "", label: "Toutes les langues" },
          ...choices.languages.map((language) => ({
            value: language,
            label: languageLabel(language),
          })),
        ]}
      />
      <SelectField
        label="Classe d'actifs"
        glossaryCode="asset-class"
        value={filters.assetClass}
        onChange={(event) => {
          onChange({ ...filters, assetClass: toAssetClass(event.target.value) });
        }}
        options={[
          { value: "", label: "Toutes les classes" },
          ...ASSET_CLASSES.map((assetClass) => ({
            value: assetClass,
            label: ASSET_CLASS_LABELS[assetClass].plural,
          })),
        ]}
      />
      <SelectField
        label="Instrument"
        glossaryCode="instrument"
        value={filters.symbol}
        onChange={(event) => {
          onChange({ ...filters, symbol: event.target.value });
        }}
        options={[
          { value: "", label: "Tous les instruments" },
          ...instruments.map((instrument) => ({
            value: instrument.symbol,
            label: `${instrument.name} (${instrument.symbol})`,
          })),
        ]}
      />
    </div>
  );
}
