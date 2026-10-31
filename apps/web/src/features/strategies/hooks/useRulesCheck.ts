import { useQuery } from "@tanstack/react-query";

import {
  checkStrategyRules,
  type StrategyRulesSchemaInput,
} from "@/shared/lib/api/generated/market-engine";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

/** Pas de requête à chaque touche : la vérification part quand la saisie s'arrête. */
const CHECK_DELAY_MS = 350;

/**
 * Les règles du constructeur, vérifiées par le serveur pendant la saisie (mêmes bornes qu'au
 * lancement du backtest) et lues en français simple (une seule rédaction, celle du serveur).
 *
 * Les règles sont suivies par leur texte JSON : l'objet est reconstruit à chaque rendu, son texte
 * ne change qu'avec la saisie.
 */
export function useRulesCheck(rules: StrategyRulesSchemaInput) {
  const text = JSON.stringify(rules);
  const settledText = useDebouncedValue(text, CHECK_DELAY_MS);
  const query = useQuery({
    queryKey: ["strategy-rules-check", settledText],
    queryFn: () => checkStrategyRules(JSON.parse(settledText) as StrategyRulesSchemaInput),
    placeholderData: (previous) => previous,
  });
  const result = query.data?.status === 200 ? query.data.data : null;
  return {
    result,
    isChecking: query.isFetching || settledText !== text,
    error: query.error,
  };
}
