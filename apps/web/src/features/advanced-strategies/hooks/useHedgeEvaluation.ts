import { useQuery } from "@tanstack/react-query";

import { evaluateHedge, type HedgeRequest } from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

/** Pas de calcul à chaque frappe du montant : il part quand la saisie s'arrête. */
const EVALUATION_DELAY_MS = 300;

/**
 * La couverture réglée (FOR-04) : ratio estimé sur la première moitié de l'année, vérifié sur la
 * seconde, par le moteur de marché. Le résultat précédent reste affiché pendant le calcul suivant ;
 * aucune demande ne part tant que la saisie est invalide (`request` nul).
 */
export function useHedgeEvaluation(request: HedgeRequest | null) {
  const text = request === null ? null : JSON.stringify(request);
  const settledText = useDebouncedValue(text, EVALUATION_DELAY_MS);
  const query = useQuery({
    queryKey: ["hedge-evaluation", settledText],
    queryFn: () => evaluateHedge(JSON.parse(settledText ?? "{}") as HedgeRequest),
    enabled: settledText !== null,
    placeholderData: (previous) => previous,
  });
  return {
    result: query.data?.status === 200 ? query.data.data : null,
    isEvaluating: query.isFetching || settledText !== text,
    problem: query.error === null ? null : toProblem(query.error).detail,
  };
}
