import { useGetEconomicCalendar } from "@/shared/lib/api/generated/market-engine";

/** Les calendriers officiels sont relus une fois par jour : une relecture par heure suffit. */
const CALENDAR_REFRESH_MS = 3_600_000;

/** Publications officielles et décisions des banques centrales à venir (UI-06, étape 3d). */
export function useEconomicCalendar() {
  const result = useGetEconomicCalendar(undefined, {
    query: { refetchInterval: CALENDAR_REFRESH_MS },
  });
  const response = result.data?.status === 200 ? result.data.data : null;
  return {
    events: response?.events ?? [],
    sources: response?.sources ?? [],
    otherCalendars: response?.otherCalendars ?? [],
    isLoading: result.isPending,
    error: result.error,
    retry: () => void result.refetch(),
  };
}
