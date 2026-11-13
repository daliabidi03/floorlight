import { useSession } from "@/features/auth/hooks/useSession";
import {
  useGetMacroIndicators,
  useGetPublicMacroIndicators,
} from "@/shared/lib/api/generated/market-engine";

/** Les chiffres changent une fois par mois au plus : relus toutes les heures suffit. */
const MACRO_REFRESH_MS = 3_600_000;

/**
 * Derniers chiffres macroéconomiques des zones des devises, et leurs sources (UI-06). Un visiteur
 * lit la route publique, sans les chiffres de la BCT (ADR-022 D1). `isEnabled` à faux retarde la
 * lecture (une bande de l'accueil encore loin de l'écran, ADR-015 D8).
 */
export function useMacroIndicators(isEnabled = true) {
  const status = useSession();
  const isKnown = status !== "checking" && isEnabled;
  const isSignedIn = status === "authenticated";
  const options = { refetchInterval: MACRO_REFRESH_MS };
  const signedIn = useGetMacroIndicators({ query: { ...options, enabled: isKnown && isSignedIn } });
  const visitor = useGetPublicMacroIndicators({
    query: { ...options, enabled: isKnown && !isSignedIn },
  });
  const result = isSignedIn ? signedIn : visitor;
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    indicators: response?.indicators ?? [],
    sources: response?.sources ?? [],
    isLoading: !isKnown || result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
