import { Search } from "lucide-react";
import { useState } from "react";

import {
  type GlossaryTermResponse,
  type GlossaryTermResponseCategory,
  useGetGlossary,
} from "@/shared/lib/api/generated/core-api";
import { formatPlainNumber } from "@/shared/i18n/format";
import { normalizeForSearch } from "@/shared/lib/search-text";
import { Button } from "@/shared/ui/Button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ErrorState } from "@/shared/ui/ErrorState";
import { FilterPills } from "@/shared/ui/FilterPills";
import { Skeleton } from "@/shared/ui/Skeleton";

const CATEGORY_LABELS: Record<GlossaryTermResponseCategory, string> = {
  MARKETS: "Marchés",
  TRADING: "Ordres",
  RISK: "Risque",
  TECHNICAL_ANALYSIS: "Analyse technique",
  FUNDAMENTAL_ANALYSIS: "Analyse fondamentale",
  BONDS: "Obligations",
  MACROECONOMICS: "Macroéconomie",
  COMMODITIES: "Matières premières",
  DERIVATIVES: "Produits dérivés",
  SIMULATION: "Simulation",
  DATA: "Données",
  ARTIFICIAL_INTELLIGENCE: "Intelligence artificielle",
};
/** Assez pour voir la forme du glossaire sans le dérouler en entier. */
const FIRST_TERMS = 6;

function matches(term: GlossaryTermResponse, search: string): boolean {
  return normalizeForSearch(`${term.term} ${term.definition}`).includes(search);
}

/**
 * Le glossaire central (EXT-08), ouvert à tous : chaque terme avec sa définition en une phrase et
 * son exemple chiffré, interrogeable et classé par rubrique. Les mêmes textes que les bulles
 * « C'est quoi ? » de l'application.
 */
export function GlossaryBrowser() {
  const glossary = useGetGlossary({ query: { staleTime: Infinity } });
  const [text, setText] = useState("");
  const [category, setCategory] = useState<GlossaryTermResponseCategory | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const terms = glossary.data?.status === 200 ? glossary.data.data.terms : null;

  if (terms === null) {
    return glossary.isError ? (
      <ErrorState
        message="Le glossaire n'a pas pu être lu."
        onRetry={() => {
          void glossary.refetch();
        }}
      />
    ) : (
      <Skeleton className="h-96 w-full" />
    );
  }
  const search = normalizeForSearch(text);
  const inCategory = terms.filter((term) => category === null || term.category === category);
  const found = inCategory
    .filter((term) => search === "" || matches(term, search))
    .sort((first, second) => first.term.localeCompare(second.term, "fr"));
  const shown = isExpanded || search !== "" ? found : found.slice(0, FIRST_TERMS);
  const counts = new Map<string, number>();
  for (const term of terms) {
    counts.set(term.category, (counts.get(term.category) ?? 0) + 1);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <label className="relative block md:w-80">
          <span className="sr-only">Chercher un terme</span>
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={text}
            maxLength={50}
            placeholder="Un mot : volatilité, spread, VaR…"
            onChange={(event) => {
              setText(event.target.value);
            }}
            className="min-h-11 w-full rounded-field border border-field-border bg-surface-1 pr-3 pl-9 text-sm text-text placeholder:text-text-muted"
          />
        </label>
        <FilterPills<GlossaryTermResponseCategory>
          label="Rubrique du glossaire"
          value={category}
          allOption={{ label: "Toutes", count: terms.length }}
          options={(Object.keys(CATEGORY_LABELS) as GlossaryTermResponseCategory[])
            .filter((value) => (counts.get(value) ?? 0) > 0)
            .map((value) => ({
              value,
              label: CATEGORY_LABELS[value],
              count: counts.get(value) ?? 0,
            }))}
          onChange={setCategory}
        />
      </div>
      {found.length === 0 ? (
        <EmptyState
          title="Aucun terme ne correspond"
          description="Essayez un autre mot, ou une autre rubrique."
        />
      ) : (
        <dl className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
          {shown.map((term) => (
            <div
              key={term.code}
              id={`terme-${term.code}`}
              className="flex scroll-mt-24 flex-col gap-1 border-t border-border pt-4"
            >
              <dt className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-text">{term.term}</span>
                <span className="text-xs text-text-muted">{CATEGORY_LABELS[term.category]}</span>
              </dt>
              <dd className="text-sm text-text">{term.definition}</dd>
              <dd className="text-sm text-text-muted">Exemple : {term.example}</dd>
            </div>
          ))}
        </dl>
      )}
      {shown.length < found.length && (
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              setIsExpanded(true);
            }}
          >
            Voir les {formatPlainNumber(found.length - shown.length)} autres termes
          </Button>
        </div>
      )}
    </div>
  );
}
