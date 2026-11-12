import { keepPreviousData } from "@tanstack/react-query";

import {
  type AssetClass,
  useGetPublicFigures,
  useGetPublicNews,
} from "@/shared/lib/api/generated/market-engine";

/** Le catalogue change avec l'administrateur : ses chiffres sont relus toutes les 10 minutes. */
const FIGURES_STALE_MS = 600_000;
/** Les flux sont lus toutes les 15 minutes : relire les titres toutes les 5 minutes suffit. */
const NEWS_REFRESH_MS = 300_000;
/** Un grand titre, puis deux rangées de trois (ADR-033 D1) : la suite est sur « Marchés ». */
const HOME_ARTICLES = 7;

/** Instruments, places de cotation et sources officielles, comptés par le serveur. */
export function usePublicFigures() {
  const result = useGetPublicFigures({ query: { staleTime: FIGURES_STALE_MS } });
  return {
    figures: result.data?.status === 200 ? result.data.data : null,
    hasError: result.isError,
    retry: () => void result.refetch(),
  };
}

/** Derniers titres de la page d'accueil, d'une classe d'actifs ou de toutes. */
export function usePublicNews(assetClass: AssetClass | null) {
  const result = useGetPublicNews(
    { limit: HOME_ARTICLES, ...(assetClass === null ? {} : { assetClass }) },
    { query: { refetchInterval: NEWS_REFRESH_MS, placeholderData: keepPreviousData } },
  );
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    articles: response?.articles ?? [],
    lastCollectedAt: response?.lastCollectedAt ?? null,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
