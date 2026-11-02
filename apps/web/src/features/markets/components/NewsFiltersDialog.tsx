import type {
  InstrumentSummary,
  NewsSourceChoiceResponse,
} from "@/shared/lib/api/generated/market-engine";
import { FiltersDialog } from "@/shared/ui/FiltersDialog";
import { MultiCombobox } from "@/shared/ui/MultiCombobox";
import { SelectField } from "@/shared/ui/SelectField";

import { ASSET_CLASS_LABELS, ASSET_CLASSES } from "../utils/labels";
import {
  languageLabel,
  type NewsFilterValues,
  newsAdvancedFilterCount,
  toAssetClass,
  toFeedLanguage,
} from "../utils/news";

interface NewsFiltersDialogProps {
  filters: NewsFilterValues;
  onChange: (filters: NewsFilterValues) => void;
  sources: NewsSourceChoiceResponse[];
  languages: string[];
  instruments: InstrumentSummary[];
  /** Nombre de titres affichés avec ces filtres (null pendant la lecture). */
  articleCount: number | null;
}

/**
 * Les filtres avancés du fil d'actualités dans une fenêtre (B3, ADR-022 D14) : source, langue,
 * classe d'actifs et instruments, ceux-ci en choix multiple avec saisie semi-automatique. Le fil
 * suit derrière ; le bouton du bas dit combien de titres on va voir.
 */
export function NewsFiltersDialog({
  filters,
  onChange,
  sources,
  languages,
  instruments,
  articleCount,
}: NewsFiltersDialogProps) {
  return (
    <FiltersDialog
      title="Filtrer les actualités"
      description="Le fil se met à jour derrière à chaque choix."
      activeCount={newsAdvancedFilterCount(filters)}
      resultCount={articleCount}
      resultLabels={{ one: "titre", other: "titres" }}
      onClear={() => {
        onChange({ ...filters, source: "", language: "", assetClass: "", symbols: [] });
      }}
    >
      <div className="sm:col-span-2">
        <MultiCombobox
          label="Instruments"
          options={instruments.map((instrument) => ({
            value: instrument.symbol,
            label: `${instrument.name} (${instrument.symbol})`,
          }))}
          values={filters.symbols}
          onChange={(symbols) => {
            onChange({ ...filters, symbols });
          }}
          placeholder="Tapez un nom ou un symbole : Airbus, KO…"
          hint="Les titres qui citent l'un des instruments choisis, ou viennent de son flux."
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
          ...sources.map((source) => ({ value: source.code, label: source.name })),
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
          ...languages.map((language) => ({ value: language, label: languageLabel(language) })),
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
    </FiltersDialog>
  );
}
