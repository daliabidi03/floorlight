import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useListAiResults } from "@/shared/lib/api/generated/ai-service";
import { listResultOwners } from "@/shared/lib/api/generated/core-api";
import { useListMarketResults } from "@/shared/lib/api/generated/market-engine";
import { useListRiskLabResults } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

import { mergedResults, type ResultModule, type ResultRow } from "../utils/admin-results";

const TEXT_DELAY_MS = 250;
const NO_NAMES: Record<string, string> = {};

/**
 * Les pseudonymes des auteurs : seul core-api les connaît. Ils sont demandés une fois les trois
 * listes arrivées, en une seule requête : demandés à l'arrivée de chaque liste, ils partaient trois
 * fois, avec trois ensembles d'auteurs (NFR-01, ADR-094). Pendant une nouvelle recherche, les noms
 * déjà connus restent affichés.
 */
function useOwnerNames(ownerIds: string[], areListsSettled: boolean) {
  const ids = [...new Set(ownerIds)].sort();
  const query = useQuery({
    queryKey: ["result-owners", ids],
    queryFn: async () => {
      const response = await listResultOwners({ ids });
      return response.data;
    },
    enabled: ids.length > 0 && areListsSettled,
    placeholderData: keepPreviousData,
  });
  return (
    query.data?.reduce<Record<string, string>>(
      (names, owner) => ({ ...names, [owner.id]: owner.displayName }),
      {},
    ) ?? NO_NAMES
  );
}

export interface MissingModule {
  module: ResultModule;
  detail: string;
}

/**
 * Les résultats de tous les utilisateurs (ADM-08) : trois services, lus chacun de son côté. Si l'un
 * ne répond pas, les autres restent à l'écran, et l'écran dit ce qui manque.
 */
export function useAdminResults(query: string) {
  const settled = useDebouncedValue(query.trim(), TEXT_DELAY_MS);
  const params = settled === "" ? undefined : { query: settled };
  const options = { query: { placeholderData: keepPreviousData } };
  const market = useListMarketResults(params, options);
  const ai = useListAiResults(params, options);
  const risk = useListRiskLabResults(params, options);
  const lists = [
    { module: "Marché" as const, query: market },
    { module: "Intelligence artificielle" as const, query: ai },
    { module: "Risk Lab" as const, query: risk },
  ];
  const results = mergedResults(
    lists.map((list) => ({
      module: list.module,
      results: list.query.data?.status === 200 ? list.query.data.data : [],
    })),
  );
  const names = useOwnerNames(
    results.map((row) => row.ownerId),
    lists.every((list) => !list.query.isFetching),
  );
  const rows: ResultRow[] = results.map((row) => ({
    ...row,
    ownerName: names[row.ownerId] ?? null,
  }));
  const missing: MissingModule[] = lists.flatMap((list) =>
    list.query.error === null
      ? []
      : [{ module: list.module, detail: toProblem(list.query.error).detail }],
  );
  return {
    rows,
    missing,
    isLoading: lists.some((list) => list.query.isPending),
    retry: () => {
      for (const list of lists) {
        void list.query.refetch();
      }
    },
  };
}
