import { formatNumber } from "@/shared/i18n/format";

import { RSI_OVERBOUGHT, RSI_OVERSOLD } from "../../utils/diagram-formulas";

/** Le RSI sur son échelle de 0 à 100, avec les zones survendue (sous 30) et surachetée (au-dessus de 70). */
export function RsiGauge({ value }: { value: number }) {
  return (
    <figure className="flex flex-col gap-1">
      <div aria-hidden="true" className="relative h-6 rounded-full bg-surface-2">
        <span
          className="absolute inset-y-0 left-0 rounded-l-full bg-gain/25"
          style={{ width: `${String(RSI_OVERSOLD)}%` }}
        />
        <span
          className="absolute inset-y-0 right-0 rounded-r-full bg-loss/25"
          style={{ width: `${String(100 - RSI_OVERBOUGHT)}%` }}
        />
        <span
          className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full bg-text"
          style={{ left: `${String(value)}%` }}
        />
      </div>
      <div className="flex justify-between text-xs text-text-muted">
        <span>0 · survendu sous {RSI_OVERSOLD}</span>
        <span>suracheté au-dessus de {RSI_OVERBOUGHT} · 100</span>
      </div>
      <figcaption className="sr-only">RSI : {formatNumber(String(value), 1)} sur 100</figcaption>
    </figure>
  );
}
