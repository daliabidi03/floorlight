import { useEffect, useState } from "react";

/**
 * La valeur, une fois qu'elle n'a plus changé pendant `delayMs` : pendant un défilement rapide,
 * les abonnements aux cotations ne suivent pas chaque ligne qui passe.
 */
export function useDebouncedValue<Value>(value: Value, delayMs: number): Value {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return settled;
}
