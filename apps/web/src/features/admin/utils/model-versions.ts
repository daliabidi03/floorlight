import type { TrendModelResponse } from "@/shared/lib/api/generated/ai-service";

/** Dix versions par page (EXT-243, A.2 n° 9). */
export const VERSIONS_PER_PAGE = 10;

/** Les versions actives en tête, puis de la plus récente à la plus ancienne. */
export function versionsInOrder(models: TrendModelResponse[]): TrendModelResponse[] {
  return [...models].sort((first, second) =>
    first.isActive === second.isActive
      ? second.trainedAt.localeCompare(first.trainedAt)
      : first.isActive
        ? -1
        : 1,
  );
}
