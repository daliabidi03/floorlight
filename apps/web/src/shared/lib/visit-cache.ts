import { hashKey, type QueryClient } from "@tanstack/react-query";

/**
 * Des lectures identiques pour tous les comptes (catalogue, glossaire), gardées le temps de la visite
 * dans cet onglet (NFR-01, ADR-094) : une page rechargée ou ouverte par un lien ne les redemande pas
 * tant qu'elles sont fraîches. La fraîcheur reste celle de la lecture (son staleTime) : passé ce
 * délai, ou après une invalidation, la lecture repart vers le serveur et remplace la copie.
 */
const STORAGE_PREFIX = "floorlight.visit-cache.";

export interface Kept<T> {
  data: T;
  /** Moment de la lecture, en millisecondes : TanStack Query en déduit la fraîcheur. */
  savedAt: number;
}

/** La copie gardée pour cette clé, si elle a moins de `maxAgeMs` ; sinon rien. */
export function readKept<T>(
  key: string,
  maxAgeMs: number,
  now: number = Date.now(),
): Kept<T> | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) {
      return null;
    }
    // Écrit par `keep` ci-dessous, pour la même clé : la même forme
    const kept = JSON.parse(raw) as Kept<T>;
    return now - kept.savedAt < maxAgeMs ? kept : null;
  } catch {
    // Stockage refusé (navigation privée) ou contenu illisible : la lecture repart au serveur
    return null;
  }
}

/** Garde une lecture réussie pour le reste de la visite. */
export function keep(key: string, data: unknown, savedAt: number): void {
  try {
    sessionStorage.setItem(
      STORAGE_PREFIX + key,
      JSON.stringify({ data, savedAt } satisfies Kept<unknown>),
    );
  } catch {
    // Stockage plein ou refusé : la page marche sans, elle relira simplement au prochain chargement
    return;
  }
}

/** Une lecture gardée pour la visite : sa clé de cache, son nom de stockage, sa durée de fraîcheur. */
export interface VisitKeptQuery {
  queryKey: readonly unknown[];
  storageKey: string;
  maxAgeMs: number;
}

/** Les réponses rangées n'ont pas d'en-têtes à elles : seul le corps est gardé. */
interface StoredResponse {
  data: unknown;
  status: number;
}

/**
 * Remet dans le cache les copies encore fraîches, avec leur date de lecture, puis garde chaque
 * nouvelle réponse venue du serveur. Une copie rangée à la main (setQueryData) n'est pas gardée.
 */
export function keepForVisit(queryClient: QueryClient, queries: VisitKeptQuery[]): void {
  for (const query of queries) {
    const kept = readKept<StoredResponse>(query.storageKey, query.maxAgeMs);
    if (kept !== null) {
      queryClient.setQueryData(
        query.queryKey,
        { ...kept.data, headers: new Headers() },
        { updatedAt: kept.savedAt },
      );
    }
  }
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || event.action.manual) {
      return;
    }
    const kept = queries.find((query) => hashKey(query.queryKey) === event.query.queryHash);
    const response = event.action.data as Partial<StoredResponse> | undefined;
    if (kept !== undefined && response?.status === 200) {
      keep(
        kept.storageKey,
        { data: response.data, status: response.status },
        event.query.state.dataUpdatedAt,
      );
    }
  });
}
