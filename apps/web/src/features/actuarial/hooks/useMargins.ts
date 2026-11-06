import { keepPreviousData } from "@tanstack/react-query";

import { type Segment, useGetProductMargins } from "@/shared/lib/api/generated/risk-lab";
import { toProblem } from "@/shared/lib/api/problem";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";

const SLIDER_DELAY_MS = 200;

export interface MarginChoice {
  modelId: string;
  productId: string;
  segment: Segment;
  rateChange: number;
  deductible: number;
}

/** La marge d'un produit : la simulation se relit quand un curseur s'arrête (ACT-02). */
export function useMargins(choice: MarginChoice) {
  const settled = useDebouncedValue(choice, SLIDER_DELAY_MS);
  const query = useGetProductMargins(settled, { query: { placeholderData: keepPreviousData } });
  return {
    report: query.data?.status === 200 ? query.data.data : null,
    problem: query.error === null ? null : toProblem(query.error),
    retry: () => void query.refetch(),
  };
}
