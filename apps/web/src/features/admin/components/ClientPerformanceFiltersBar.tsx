import { useState } from "react";

import type {
  ListClientPerformancesPopulation,
  ListClientPerformancesSort,
} from "@/shared/lib/api/generated/core-api";
import { Button } from "@/shared/ui/Button";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

import {
  type ClientPerformanceFilters,
  DEFAULT_CLIENT_FILTERS,
} from "../hooks/useClientPerformances";

const POPULATION_OPTIONS: { value: ListClientPerformancesPopulation; label: string }[] = [
  { value: "ALL", label: "Tous les clients" },
  { value: "REAL", label: "Clients réels" },
  { value: "DEMO", label: "Clients de démonstration" },
  // Les comptes des parcours automatiques, jamais comptés parmi les clients réels (AUD-28)
  { value: "TEST", label: "Comptes de test" },
];

const SORT_OPTIONS: { value: ListClientPerformancesSort; label: string }[] = [
  { value: "RETURN_DESC", label: "Meilleur rendement" },
  { value: "RETURN_ASC", label: "Moins bon rendement" },
  { value: "VALUE_DESC", label: "Plus grande valeur" },
  { value: "ACTIVITY_DESC", label: "Activité la plus récente" },
  { value: "NAME_ASC", label: "Pseudonyme" },
];

/** Filtres de la liste des clients : pseudonyme, vrais clients ou démonstration (ADR-017), ordre. */
export function ClientPerformanceFiltersBar({
  onApply,
}: {
  onApply: (filters: ClientPerformanceFilters) => void;
}) {
  const [draft, setDraft] = useState(DEFAULT_CLIENT_FILTERS);
  return (
    <form
      role="search"
      aria-label="Filtrer les clients"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
      className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end"
    >
      <TextField
        label="Rechercher un pseudonyme"
        value={draft.query}
        onChange={(event) => {
          setDraft({ ...draft, query: event.target.value });
        }}
      />
      <SelectField
        label="Clients"
        value={draft.population}
        onChange={(event) => {
          setDraft({
            ...draft,
            population: event.target.value as ListClientPerformancesPopulation,
          });
        }}
        options={POPULATION_OPTIONS}
      />
      <SelectField
        label="Trier par"
        value={draft.sort}
        onChange={(event) => {
          setDraft({ ...draft, sort: event.target.value as ListClientPerformancesSort });
        }}
        options={SORT_OPTIONS}
      />
      <Button type="submit" variant="secondary">
        Filtrer
      </Button>
    </form>
  );
}
