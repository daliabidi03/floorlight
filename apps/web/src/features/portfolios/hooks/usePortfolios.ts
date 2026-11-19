import { useQueryClient } from "@tanstack/react-query";

import {
  getGetPortfolioAllocationQueryKey,
  getGetPortfolioPerformanceQueryKey,
  getGetPortfolioQueryKey,
  getGetPortfolioRiskLightQueryKey,
  getGetPortfolioRiskQueryKey,
  getListRiskAlertsQueryKey,
  getListRiskSnapshotsQueryKey,
  getListPortfolioPositionsQueryKey,
  getListPortfoliosQueryKey,
  getListPortfolioTransactionsQueryKey,
  type ListPortfolioPositionsStatus,
  type listPortfoliosResponse,
  useGetPortfolio,
  useGetPortfolioAllocation,
  useListPortfolioPositions,
  useListPortfolios,
  useListPortfolioTransactions,
  useOpenPortfolio,
  useRenamePortfolio,
  useResetPortfolio,
} from "@/shared/lib/api/generated/core-api";

/**
 * Les portefeuilles de l'utilisateur connecté (TRD-04), du plus ancien au plus récent ; rien n'est
 * demandé si `isEnabled` est faux (utilisateur sans la permission de gérer des portefeuilles).
 */
export function usePortfolios(isEnabled = true) {
  const query = useListPortfolios({ query: { enabled: isEnabled } });
  return {
    portfolios: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * Un portefeuille : liquidités, valeur investie, valeur totale et gain depuis le début (UI-03).
 * La liste de mes portefeuilles porte déjà chacun, construit de la même façon par le serveur
 * (PortfolioResponse.from) : tant qu'elle est fraîche, le portefeuille en vient, sans seconde
 * requête (NFR-01, ADR-094) ; ensuite, il se relit seul.
 */
export function usePortfolio(portfolioId: string) {
  const queryClient = useQueryClient();
  const query = useGetPortfolio(portfolioId, {
    query: {
      retry: false,
      initialData: () => {
        const list = queryClient.getQueryData<listPortfoliosResponse>(getListPortfoliosQueryKey());
        const listed =
          list?.status === 200 ? list.data.find((item) => item.id === portfolioId) : undefined;
        return listed === undefined
          ? undefined
          : { data: listed, status: 200 as const, headers: new Headers() };
      },
      initialDataUpdatedAt: () =>
        queryClient.getQueryState(getListPortfoliosQueryKey())?.dataUpdatedAt,
    },
  });
  return {
    portfolio: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Journal des mouvements de liquidités d'un portefeuille, dans l'ordre où ils ont eu lieu. */
export function usePortfolioJournal(portfolioId: string) {
  const query = useListPortfolioTransactions(portfolioId);
  return {
    lines: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/**
 * Positions d'un portefeuille (UI-04) : ouvertes, au dernier cours et au taux du moment ; ou
 * fermées, avec leur prix de sortie et leur P&L réalisé.
 */
export function usePortfolioPositions(
  portfolioId: string | null,
  status: ListPortfolioPositionsStatus = "OPEN",
) {
  const query = useListPortfolioPositions(
    portfolioId ?? "",
    { status },
    { query: { enabled: portfolioId !== null } },
  );
  return {
    positions: query.data?.status === 200 ? query.data.data : null,
    isLoading: portfolioId !== null && query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Répartition par classe d'actifs et par devise, liquidités comprises (UI-03). */
export function usePortfolioAllocation(portfolioId: string) {
  const query = useGetPortfolioAllocation(portfolioId);
  return {
    allocation: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
    retry: () => void query.refetch(),
  };
}

/** Après une action, la liste, le portefeuille et son journal sont relus. */
function useRefreshPortfolio() {
  const queryClient = useQueryClient();
  return (portfolioId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListPortfoliosQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getGetPortfolioQueryKey(portfolioId) }),
      queryClient.invalidateQueries({
        queryKey: getListPortfolioTransactionsQueryKey(portfolioId),
      }),
    ]);
}

export function useOpenPortfolioAction() {
  const queryClient = useQueryClient();
  return useOpenPortfolio({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListPortfoliosQueryKey() }),
    },
  });
}

export function useRenamePortfolioAction() {
  const refresh = useRefreshPortfolio();
  return useRenamePortfolio({
    mutation: { onSuccess: (_, { portfolioId }) => refresh(portfolioId) },
  });
}

/**
 * Après une réinitialisation, en plus : les positions (retirées), la répartition et le risque
 * (tout est en liquidités).
 */
function useRefreshAfterReset() {
  const queryClient = useQueryClient();
  const refresh = useRefreshPortfolio();
  return (portfolioId: string) =>
    Promise.all([
      refresh(portfolioId),
      queryClient.invalidateQueries({ queryKey: getListPortfolioPositionsQueryKey(portfolioId) }),
      queryClient.invalidateQueries({ queryKey: getGetPortfolioAllocationQueryKey(portfolioId) }),
      queryClient.invalidateQueries({ queryKey: getGetPortfolioRiskQueryKey(portfolioId) }),
      queryClient.invalidateQueries({ queryKey: getGetPortfolioRiskLightQueryKey(portfolioId) }),
      queryClient.invalidateQueries({ queryKey: getGetPortfolioPerformanceQueryKey(portfolioId) }),
      queryClient.invalidateQueries({ queryKey: getListRiskSnapshotsQueryKey(portfolioId) }),
      queryClient.invalidateQueries({ queryKey: getListRiskAlertsQueryKey(portfolioId) }),
    ]);
}

export function useResetPortfolioAction() {
  const refresh = useRefreshAfterReset();
  return useResetPortfolio({
    mutation: { onSuccess: (_, { portfolioId }) => refresh(portfolioId) },
  });
}
