import type { InstrumentSummary } from "@/shared/lib/api/generated/market-engine";
import { SelectField } from "@/shared/ui/SelectField";

import { useNewsFilterChoices } from "../hooks/useNews";
import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import { languageLabel, type NewsFilterValues, toAssetClass, toFeedLanguage } from "../utils/news";

interface NewsFiltersProps {
  filters: NewsFilterValues;
  onChange: (filters: NewsFilterValues) => void;
  /** Instruments proposés dans le filtre « Instrument ». */
  instruments: InstrumentSummary[];
}

/** Filtres du fil d'actualités : source, langue, classe d'actifs, instrument (ADR-011). */
export function NewsFilters({ filters, onChange, instruments }: NewsFiltersProps) {
  const choices = useNewsFilterChoices();
  return (
    <div
      role="group"
      aria-label="Filtrer les actualités"
      className="mb-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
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
