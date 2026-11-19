import { type QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getCountMyUnreadNotificationsQueryKey,
  getGetMyAvatarQueryKey,
  getGetMyPreferencesQueryKey,
  getGetMyProfileQueryKey,
  getGetMyWatchlistQueryKey,
  getListMyPriceAlertsQueryKey,
  getMyNotificationSummary,
  getMyStartup,
  type NotificationSummaryResponse,
  type StartupResponse,
} from "@/shared/lib/api/generated/core-api";
import {
  getGetMarketStatusQueryKey,
  getListMarketsQueryKey,
  getMarketOpening,
  type MarketOpeningResponse,
} from "@/shared/lib/api/generated/market-engine";

/** Une lecture d'ouverture par session : ensuite, chaque partie se relit seule, à son adresse. */
export const STARTUP_QUERY_KEY = ["/api/v1/me/startup", "ouverture"] as const;

/** Les réponses rangées n'ont pas d'en-têtes à elles : la lecture groupée les a portés. */
function seeded<T, S extends number>(data: T, status: S) {
  return { data, status, headers: new Headers() };
}

/** Chaque partie de l'ouverture dans le cache de sa lecture séparée, comme si elle venait d'être lue. */
function seedStartup(queryClient: QueryClient, startup: StartupResponse): void {
  queryClient.setQueryData(getGetMyProfileQueryKey(), seeded(startup.profile, 200));
  queryClient.setQueryData(getGetMyPreferencesQueryKey(), seeded(startup.preferences, 200));
  queryClient.setQueryData(
    getGetMyAvatarQueryKey(),
    startup.avatar === null ? seeded(undefined, 204) : seeded(startup.avatar, 200),
  );
  // Sans la permission de lire le marché, la liste de suivi n'est pas lue du tout
  if (startup.watchlist !== null) {
    queryClient.setQueryData(getGetMyWatchlistQueryKey(), seeded(startup.watchlist, 200));
  }
}

function seedNotificationSummary(queryClient: QueryClient, summary: NotificationSummaryResponse) {
  queryClient.setQueryData(
    getCountMyUnreadNotificationsQueryKey(),
    seeded({ unreadCount: summary.unreadCount }, 200),
  );
  queryClient.setQueryData(getListMyPriceAlertsQueryKey(), seeded(summary.priceAlerts, 200));
}

function seedMarketOpening(queryClient: QueryClient, opening: MarketOpeningResponse) {
  queryClient.setQueryData(getGetMarketStatusQueryKey(), seeded(opening.status, 200));
  queryClient.setQueryData(getListMarketsQueryKey(), seeded(opening.markets, 200));
}

/**
 * Les trois lectures groupées de l'ouverture, en parallèle (ADR-094) : mon compte, ma barre du
 * haut, l'état du marché. Une partie en échec n'est pas rangée : l'écran qui en a besoin la relit
 * seule, comme avant.
 */
async function readStartup(queryClient: QueryClient, signal: AbortSignal): Promise<true> {
  const [startup, summary, opening] = await Promise.allSettled([
    getMyStartup({ signal }),
    getMyNotificationSummary({ signal }),
    getMarketOpening({ signal }),
  ]);
  if (summary.status === "fulfilled") {
    seedNotificationSummary(queryClient, summary.value.data);
  }
  if (opening.status === "fulfilled" && opening.value.status === 200) {
    seedMarketOpening(queryClient, opening.value.data);
  }
  if (startup.status === "rejected") {
    throw startup.reason;
  }
  seedStartup(queryClient, startup.value.data);
  return true;
}

/**
 * L'ouverture de l'application en trois requêtes au lieu de huit (NFR-01, ADR-094) : compte,
 * préférences, photo, liste de suivi, cloche, alertes, mode des données et places de cotation. Le profil et les préférences attendent
 * qu'elle soit finie, réussie ou non : réussie, ils sont déjà en cache ; en échec, ils se lisent seuls.
 */
export function useStartupReads(isEnabled: boolean): { isSettled: boolean } {
  const queryClient = useQueryClient();
  const startup = useQuery({
    queryKey: STARTUP_QUERY_KEY,
    queryFn: ({ signal }) => readStartup(queryClient, signal),
    enabled: isEnabled,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    // En échec, chaque lecture se fait seule : un nouvel abonné ne relance pas l'ouverture
    retryOnMount: false,
  });
  return { isSettled: startup.isSuccess || startup.isError };
}
