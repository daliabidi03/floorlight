import type { CorrelationResponse } from "@/shared/lib/api/generated/core-api";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";
import { TermLabel } from "@/shared/ui/TermLabel";

import { correlationMatrix, signedCoefficient, summarizeCorrelations } from "../utils/risk";

const TITLE = "Corrélations des rendements journaliers";

/** Teinte la plus forte (corrélation ±1) mêlée au fond : le texte reste lisible dans les deux thèmes. */
const MAX_TINT_PERCENT = 45;

/**
 * Couleur divergente (docs/02 §6) : orange quand les deux bougent ensemble, bleu quand ils bougent en
 * sens contraire, fond neutre près de 0. Le chiffre est toujours écrit : la couleur n'est pas le seul
 * signal (NFR-02).
 */
function cellColor(coefficient: number | null): string | undefined {
  if (coefficient === null) {
    return undefined;
  }
  const tint = Math.round(Math.abs(coefficient) * MAX_TINT_PERCENT);
  const hue = coefficient >= 0 ? "var(--chart-6)" : "var(--chart-5)";
  return `color-mix(in srgb, ${hue} ${String(tint)}%, var(--surface-1))`;
}

/** Corrélations des rendements journaliers des positions (RSK-02), en carte de chaleur. */
export function CorrelationMatrix({
  symbols,
  pairs,
}: {
  symbols: string[];
  pairs: CorrelationResponse[];
}) {
  const matrix = correlationMatrix(symbols, pairs);
  const takeaway = summarizeCorrelations(pairs);
  return (
    <figure aria-label={TITLE} className="flex flex-col gap-2">
      <figcaption className="text-sm font-medium text-text">
        <TermLabel label="Corrélations" code="correlation" /> des rendements journaliers, de −1 à +1
      </figcaption>
      <div className="overflow-x-auto">
        <table className="border-collapse text-sm">
          <caption className="sr-only">{TITLE}</caption>
          <thead>
            <tr>
              <th scope="col" className="p-2">
                <span className="sr-only">Instrument</span>
              </th>
              {symbols.map((symbol) => (
                <th key={symbol} scope="col" className="p-2 text-right font-medium text-text-muted">
                  {symbol}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {symbols.map((symbol, row) => (
              <tr key={symbol}>
                <th scope="row" className="p-2 text-left font-medium text-text-muted">
                  {symbol}
                </th>
                {(matrix[row] ?? []).map((coefficient, column) => (
                  <td
                    key={symbols[column]}
                    className="min-w-16 border border-border p-2 text-right font-numeric text-text"
                    style={{ backgroundColor: cellColor(coefficient) }}
                  >
                    {coefficient === null ? (
                      <span title="Série sans variation : pas de corrélation">—</span>
                    ) : (
                      signedCoefficient(coefficient)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-muted">
        Orange : ils bougent ensemble ; bleu : en sens contraire ; « — » : une des séries ne varie
        pas.
      </p>
      {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
    </figure>
  );
}
