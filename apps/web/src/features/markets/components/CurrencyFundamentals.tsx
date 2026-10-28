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

/**
 * Fiche fondamentale d'une paire de devises (ANA-02) : taux directeur et inflation des deux
 * zones, et leurs écarts.
 */
export function CurrencyFundamentals({ pair }: { pair: CurrencyFundamentalsResponse }) {
  const caption = "Taux directeur et inflation des deux zones";
  const takeaway = currencyTakeaway(pair);
  const unfollowed = [pair.base, pair.quote]
    .filter((zone) => zone.zone === null)
    .map((zone) => zone.currency);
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
                  {zone.zone === null
                    ? zone.currency
                    : `${ZONE_LABELS[zone.zone]} (${zone.currency})`}
                </th>
              ))}
              <th scope="col" className={`${HEADER} text-right`}>
                <span className="inline-flex items-center gap-1">
                  Écart
                  <InfoBubble code="rate-differential" label="Écart" />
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
                        <InfoBubble code={choice.glossaryCode} label={choice.label} />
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
      {unfollowed.length > 0 && (
        <p className="text-sm text-text-muted">
          Floorlight ne suit pas encore le taux directeur ni l'inflation de cette zone :{" "}
          {unfollowed.join(", ")}.
        </p>
      )}
      {takeaway !== null && <TakeawayLine>{takeaway}</TakeawayLine>}
    </div>
  );
}
