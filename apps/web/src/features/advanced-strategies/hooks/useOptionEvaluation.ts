import { useQuery } from "@tanstack/react-query";

import {
  evaluateOptionStrategy,
  type OptionStrategyRequest,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

/** Pas de calcul à chaque cran d'un curseur : il part quand le réglage s'arrête. */
const EVALUATION_DELAY_MS = 300;

/**
 * Prix de Black-Scholes, sensibilités et gain ou perte de la stratégie réglée (FOR-04), calculés
 * par le moteur de marché avec le cours, la volatilité et le taux du moment. Le résultat
 * précédent reste affiché pendant le calcul suivant.
 *
 * La demande est suivie par son texte JSON : l'objet est reconstruit à chaque rendu, son texte ne
 * change qu'avec le réglage.
 */
export function useOptionEvaluation(request: OptionStrategyRequest) {
  const text = JSON.stringify(request);
  const settledText = useDebouncedValue(text, EVALUATION_DELAY_MS);
  const query = useQuery({
    queryKey: ["option-strategy-evaluation", settledText],
    queryFn: () => evaluateOptionStrategy(JSON.parse(settledText) as OptionStrategyRequest),
    placeholderData: (previous) => previous,
  });
  return {
    result: query.data?.status === 200 ? query.data.data : null,
    isEvaluating: query.isFetching || settledText !== text,
    problem: query.error === null ? null : toProblem(query.error).detail,
    retry: () => void query.refetch(),
  };
}
