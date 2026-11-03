import { usePublicSources } from "@/features/sources/hooks/usePublicSources";

/** Les institutions publiques parmi les sources de Floorlight (ADR-015 D6). */
export function useOfficialSources(isEnabled: boolean) {
  const { sources, hasError, retry } = usePublicSources(isEnabled);
  return {
    sources: sources?.filter((source) => source.isOfficial) ?? [],
    isLoading: isEnabled && sources === null && !hasError,
    hasError,
    retry,
  };
}
