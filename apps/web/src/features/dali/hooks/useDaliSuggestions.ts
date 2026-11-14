import { useLocation } from "react-router";

import { useGetDaliSuggestions } from "@/shared/lib/api/generated/core-api";

/**
 * Les trois questions que Dali propose sur la page ouverte (EXT-119), écrites et vérifiées dans
 * core-api : chacune a sa réponse dans les contenus du site.
 */
export function useDaliSuggestions({ isEnabled }: { isEnabled: boolean }) {
  const { pathname } = useLocation();
  const query = useGetDaliSuggestions({ page: pathname }, { query: { enabled: isEnabled } });
  return {
    questions: query.data?.status === 200 ? query.data.data.questions : null,
    // Sans suggestions, le panneau reste utilisable : on écrit sa question soi-même
    isUnavailable: query.isError,
  };
}
