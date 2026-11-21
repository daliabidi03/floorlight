import { useSession } from "@/features/auth/hooks/useSession";
import {
  useGetEconomicCalendar,
  useGetPublicEconomicCalendar,
} from "@/shared/lib/api/generated/market-engine";

/** Les calendriers officiels sont relus une fois par jour : une relecture par heure suffit. */
const CALENDAR_REFRESH_MS = 3_600_000;
/** Un visiteur voit les deux semaines à venir (route publique, ADR-022 D7). */
const PUBLIC_DAYS = 14;

/**
 * Publications officielles et décisions des banques centrales à venir (UI-06, étape 3d).
 * `isEnabled` à faux retarde la lecture (une bande de l'accueil encore loin de l'écran).
 */
export function useEconomicCalendar(isEnabled = true) {
  const status = useSession();
  const isKnown = status !== "checking" && isEnabled;
  const isSignedIn = status === "authenticated";
  // Frais jusqu'au prochain relevé : l'agenda court et le calendrier complet de Marchés (EXT-226)
  // lisent le même cache
  const options = { refetchInterval: CALENDAR_REFRESH_MS, staleTime: CALENDAR_REFRESH_MS };
  const signedIn = useGetEconomicCalendar(undefined, {
    query: { ...options, enabled: isKnown && isSignedIn },
  });
  const visitor = useGetPublicEconomicCalendar(
    { days: PUBLIC_DAYS },
    { query: { ...options, enabled: isKnown && !isSignedIn } },
  );
  const result = isSignedIn ? signedIn : visitor;
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    events: response?.events ?? [],
    sources: response?.sources ?? [],
    otherCalendars: response?.otherCalendars ?? [],
    isLoading: !isKnown || result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
