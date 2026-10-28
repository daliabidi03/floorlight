import { useQueryClient } from "@tanstack/react-query";

import {
  getListPortfolioPositionsQueryKey,
  getListProtectionsQueryKey,
  useListProtections,
  useProtectPosition,
  useRemoveProtection,
} from "@/shared/lib/api/generated/core-api";

/** Protections en attente ou actives d'un portefeuille (RSK-03), par instrument. */
export function useProtections(portfolioId: string) {
  const query = useListProtections({ portfolioId });
  return {
    protections: query.data?.status === 200 ? query.data.data : null,
    isLoading: query.isPending,
    error: query.error,
  };
}

function useRefreshProtections() {
  const queryClient = useQueryClient();
  return (portfolioId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListProtectionsQueryKey({ portfolioId }) }),
      queryClient.invalidateQueries({ queryKey: getListPortfolioPositionsQueryKey(portfolioId) }),
    ]);
}

export function useProtectAction() {
  const refresh = useRefreshProtections();
  return useProtectPosition({
    mutation: { onSuccess: (response) => refresh(response.data.portfolioId) },
  });
}

export function useRemoveProtectionAction() {
  const refresh = useRefreshProtections();
  return useRemoveProtection({
    mutation: { onSuccess: (response) => refresh(response.data.portfolioId) },
  });
}
