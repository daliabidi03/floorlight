import { QueryClient } from "@tanstack/react-query";

import { getGetGlossaryQueryKey } from "@/shared/lib/api/generated/core-api";
import { getListInstrumentsQueryKey } from "@/shared/lib/api/generated/market-engine";
import { retryDelay, shouldRetry } from "@/shared/lib/api/retry-policy";
import { keepForVisit, type VisitKeptQuery } from "@/shared/lib/visit-cache";

/** Une donnée lue reste fraîche 30 secondes : changer d'écran ne relance pas chaque lecture. */
export const STALE_TIME_MS = 30_000;

/**
 * Le cache des requêtes de l'application (TanStack Query). Les tests qui doivent se comporter
 * comme l'application (fraîcheur des données comprise) créent le même.
 */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME_MS,
        retry: shouldRetry,
        retryDelay,
        refetchOnWindowFocus: false,
      },
    },
  });
}

/** Le catalogue est gardé 5 minutes, comme en mémoire (useInstrumentCatalogue). */
const CATALOGUE_KEPT_MS = 5 * 60_000;
/** Le glossaire ne change qu'à une mise en ligne. */
const GLOSSARY_KEPT_MS = 30 * 60_000;

/**
 * Les lectures identiques pour tous les comptes, gardées le temps de la visite (NFR-01, ADR-094) :
 * une page rechargée ou ouverte par un lien ne les redemande pas tant qu'elles sont fraîches. Les
 * places et le mode des données arrivent, eux, avec l'ouverture (useStartupReads).
 */
const VISIT_KEPT_QUERIES: VisitKeptQuery[] = [
  {
    queryKey: getListInstrumentsQueryKey(),
    storageKey: "instruments",
    maxAgeMs: CATALOGUE_KEPT_MS,
  },
  {
    queryKey: getListInstrumentsQueryKey({ featuredOnly: true }),
    storageKey: "instruments-featured",
    maxAgeMs: CATALOGUE_KEPT_MS,
  },
  { queryKey: getGetGlossaryQueryKey(), storageKey: "glossary", maxAgeMs: GLOSSARY_KEPT_MS },
];

/** Le cache de l'application dans le navigateur : celui de l'application, plus la visite. */
export function createBrowserQueryClient(): QueryClient {
  const queryClient = createAppQueryClient();
  keepForVisit(queryClient, VISIT_KEPT_QUERIES);
  return queryClient;
}
