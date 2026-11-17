import {
  type StructuredValuationRequest,
  useValueStructuredProduct,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

/** Valoriser un produit structuré par Black-Scholes, sur un vrai cours (EXT-145). */
export function useStructuredProduct() {
  const valuation = useValueStructuredProduct();
  return {
    value: (data: StructuredValuationRequest) => {
      valuation.mutate({ data });
    },
    isValuing: valuation.isPending,
    result: valuation.data?.status === 200 ? valuation.data.data : null,
    problem: valuation.error === null ? null : toProblem(valuation.error),
  };
}
