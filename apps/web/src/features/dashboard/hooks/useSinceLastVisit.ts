import { useEffect } from "react";

import { useRecordPortfolioVisit } from "@/shared/lib/api/generated/core-api";

/** Ouvrir le tableau de bord note la visite ; le serveur répond ce qui a changé depuis (UI-02). */
export function useSinceLastVisit(portfolioId: string) {
  const { mutate, data } = useRecordPortfolioVisit();
  useEffect(() => {
    mutate({ portfolioId });
  }, [mutate, portfolioId]);
  return data?.status === 200 ? data.data : null;
}
