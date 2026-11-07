import { useEffect, useState } from "react";

import {
  type CurveLabRequest,
  useGetCurveLab,
  usePriceOnCurveLab,
} from "@/shared/lib/api/generated/market-engine";
import { toProblem } from "@/shared/lib/api/problem";

const SETTLE_MS = 150;

/** Le laboratoire de courbe d'une obligation (EXT-06) : ses réglages de départ, puis les prix. */
export function useCurveLab(symbol: string) {
  const start = useGetCurveLab(symbol);
  const pricing = usePriceOnCurveLab();
  const [request, setRequest] = useState<CurveLabRequest | null>(null);
  const { mutate } = pricing;
  // Un curseur qui glisse envoie une valeur par pas : seule la dernière part
  useEffect(() => {
    if (request === null) {
      return undefined;
    }
    const timer = setTimeout(() => {
      mutate({ symbol, data: request });
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [mutate, request, symbol]);
  return {
    start: start.data?.status === 200 ? start.data.data : null,
    error: start.error,
    retry: () => void start.refetch(),
    price: setRequest,
    pricing: pricing.data?.status === 200 ? pricing.data.data : null,
    problem: pricing.error === null ? null : toProblem(pricing.error).detail,
  };
}
