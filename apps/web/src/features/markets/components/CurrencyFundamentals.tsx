import type {
  CurrencyFundamentalsResponse,
  MacroIndicatorKind,
} from "@/shared/lib/api/generated/market-engine";
import { InfoBubble } from "@/shared/ui/InfoBubble";
import { TakeawayLine } from "@/shared/ui/TakeawayLine";

import { currencyTakeaway } from "../utils/fundamentals";
import { formatPointChange, MACRO_INDICATORS, ZONE_LABELS } from "../utils/macro";
import { MacroIndicatorCell } from "./MacroIndicatorCell";

const HEADER = "border-b border-border bg-surface-2 px-4 py-2 font-medium text-text-muted";
const ROWS: { kind: MacroIndicatorKind; zoneKey: "policyRate" | "inflation" }[] = [
  { kind: "POLICY_RATE", zoneKey: "policyRate" },
  { kind: "INFLATION", zoneKey: "inflation" },
];
const DIFFERENTIAL = {
  term: "Écart entre les deux zones",
  definition:
    "Taux de la devise de base moins celui de la devise de cotation. À risque égal, l'argent va vers la devise la mieux rémunérée : c'est le « portage » (carry trade).",
  example: "2,50 % pour l'euro, 3,875 % pour le dollar : -1,375 point, en faveur du dollar.",
};

/**
 * Fiche fondamentale d'une paire de devises (ANA-02) : taux directeur et inflation des deux
 * zones, et leurs écarts.
 */
export function CurrencyFundamentals({ pair }: { pair: CurrencyFundamentalsResponse }) {
  const caption = "Taux directeur et inflation des deux zones";
  const takeaway = currencyTakeaway(pair);
  const differentials = {
    policyRate: pair.policyRateDifferential,
    inflation: pair.inflationDifferential,
  };
  return (
    <div className="flex flex-col gap-4">
      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="relative overflow-x-auto rounded-card border border-border"
      >
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className={`${HEADER} text-left`}>
                Indicateur
              </th>
              {[pair.base, pair.quote].map((zone) => (
                <th key={zone.currency} scope="col" className={`${HEADER} text-right`}>
                  {ZONE_LABELS[zone.zone]} ({zone.currency})
                </th>
              ))}
              <th scope="col" className={`${HEADER} text-right`}>
                <span className="inline-flex items-center gap-1">
                  Écart
                  <InfoBubble {...DIFFERENTIAL} />
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ kind, zoneKey }) => {
              const choice = MACRO_INDICATORS.find((indicator) => indicator.kind === kind);
              const differential = differentials[zoneKey];
              return (
                <tr key={kind} className="border-b border-border last:border-b-0">
                  <th scope="row" className="px-4 py-3 text-left align-top font-normal text-text">
                    <span className="inline-flex items-center gap-1">
                      {choice?.label}
                      {choice !== undefined && (
                        <InfoBubble
                          term={choice.label}
                          definition={choice.definition}
                          example={choice.example}
                        />
                      )}
                    </span>
                  </th>
                  <MacroIndicatorCell indicator={pair.base[zoneKey] ?? undefined} />
                  <MacroIndicatorCell indicator={pair.quote[zoneKey] ?? undefined} />
                  <td className="px-4 py-3 text-right align-top font-numeric text-text">
                    {differential === null ? "—" : formatPointChange(kind, differential)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
    </div>
  );
}
