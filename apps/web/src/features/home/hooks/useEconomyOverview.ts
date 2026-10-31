import { useSession } from "@/features/auth/hooks/useSession";
import {
  useGetPublicStrategyShowcase,
  useGetStrategyShowcase,
  useGetWorldInflation,
} from "@/shared/lib/api/generated/market-engine";
import { ApiError } from "@/shared/lib/api/http-client";

/** L'inflation est publiée une fois par an et relevée chaque jour : relue chaque heure. */
const SLOW_REFRESH_MS = 3_600_000;
const NOT_FOUND = 404;

/** Dernière inflation de chaque pays, pour la carte du monde (ADR-022 D7). */
export function useWorldInflation() {
  const result = useGetWorldInflation({ query: { staleTime: SLOW_REFRESH_MS } });
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    inflation: response,
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}

/**
 * La vitrine des stratégies : un visiteur voit le backtest d'une obligation calculée sur les
 * courbes officielles, un inscrit celui de Coca-Cola (ADR-022 D6). Recalculée chaque jour.
 */
export function useStrategyShowcase() {
  const status = useSession();
  const isKnown = status !== "checking";
  const isSignedIn = status === "authenticated";
  const options = { staleTime: SLOW_REFRESH_MS, retry: false };
  const signedIn = useGetStrategyShowcase({
    query: { ...options, enabled: isKnown && isSignedIn },
  });
  const visitor = useGetPublicStrategyShowcase({
    query: { ...options, enabled: isKnown && !isSignedIn },
  });
  const result = isSignedIn ? signedIn : visitor;
  const showcase = result.data?.status === 200 ? result.data.data : null;
  // 404 « SHOWCASE_NOT_READY » : la vitrine se calcule quelques minutes après le démarrage
  const isNotReady = result.error instanceof ApiError && result.error.status === NOT_FOUND;
  return {
    showcase,
    isNotReady,
    isLoading: !isKnown || result.isPending,
    error: isNotReady ? null : result.error,
    retry: () => void result.refetch(),
  };
}
