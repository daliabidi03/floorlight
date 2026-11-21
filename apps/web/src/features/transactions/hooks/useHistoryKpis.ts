import {
  type ExecutionHistoryItemResponse,
  type ListExecutionsSide,
  useListExecutions,
} from "@/shared/lib/api/generated/core-api";

import { type HistoryView, toFilterParams } from "../utils/history-view";

/** Une ligne suffit : le serveur donne le nombre de transactions qui passent les filtres. */
const COUNT_ONLY = { page: 0, size: 1 } as const;

/**
 * Les chiffres en tête de l'historique (EXT-229), avec les filtres de la page : nombre d'achats,
 * nombre de ventes, dernière exécution. Rien n'est demandé deux fois : un sens déjà filtré donne
 * son compte par le tableau (et 0 pour l'autre) ; la dernière exécution est la première ligne du
 * tableau quand il est trié du plus récent au plus ancien, en première page.
 */
export function useHistoryKpis(
  view: HistoryView,
  tableTotal: number,
  tableItems: readonly ExecutionHistoryItemResponse[],
) {
  const filters = toFilterParams(view);
  const isSideFiltered = view.filters.side !== "";
  const countOf = (side: ListExecutionsSide) => ({
    ...filters,
    ...COUNT_ONLY,
    side,
  });
  const buys = useListExecutions(countOf("BUY"), { query: { enabled: !isSideFiltered } });
  const sells = useListExecutions(countOf("SELL"), { query: { enabled: !isSideFiltered } });
  const isTableNewestFirst = view.sort === "EXECUTED_AT" && !view.isAscending && view.page === 0;
  const latest = useListExecutions(
    { ...filters, ...COUNT_ONLY, sort: "EXECUTED_AT", isAscending: false },
    { query: { enabled: !isTableNewestFirst } },
  );
  const totalOf = (result: typeof buys) =>
    result.data?.status === 200 ? result.data.data.totalCount : null;
  const sideCount = (side: ListExecutionsSide, result: typeof buys) =>
    isSideFiltered ? (view.filters.side === side ? tableTotal : 0) : totalOf(result);
  const latestItems = isTableNewestFirst
    ? tableItems
    : latest.data?.status === 200
      ? latest.data.data.items
      : [];
  return {
    buyCount: sideCount("BUY", buys),
    sellCount: sideCount("SELL", sells),
    latest: latestItems[0] ?? null,
  };
}
