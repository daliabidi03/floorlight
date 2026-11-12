import { Link } from "react-router";

import { formatPercent } from "@/shared/i18n/format";
import type { OverviewItemResponse } from "@/shared/lib/api/generated/market-engine";
import { ChangeValue } from "@/shared/ui/ChangeValue";

import { formatOverviewValue, rateChangeText, unitOf } from "../utils/overview";

/**
 * Le chiffre d'une ligne ou d'une carte du résumé (EXT-90) : la dernière valeur et sa variation du
 * jour. Un cours que son fournisseur réserve aux inscrits n'a aucun chiffre (ADR-015 D2) : « visible
 * après connexion », jamais un prix inventé.
 */
export function SummaryFigure({ item }: { item: OverviewItemResponse }) {
  if (item.isRestricted) {
    return (
      <Link to="/login" className="d-figure__reserved">
        visible après connexion
      </Link>
    );
  }
  const unit = unitOf(item);
  const rateChange = rateChangeText(item);
  return (
    <span className="d-figure">
      <span className="d-figure__value d-numeral">
        {formatOverviewValue(item)}
        {unit !== "" && <span className="d-figure__unit"> {unit}</span>}
      </span>
      {rateChange !== undefined ? (
        // Un taux monte ou descend, sans être un gain ni une perte
        <ChangeValue ratio={item.change} direction={item.change ?? 0} text={rateChange} isNeutral />
      ) : (
        item.changeRatio !== null && (
          <ChangeValue
            ratio={item.changeRatio}
            direction={item.changeRatio}
            text={formatPercent(item.changeRatio, 2)}
          />
        )
      )}
    </span>
  );
}
