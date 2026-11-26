import { formatDate } from "@/shared/i18n/format";
import type { ReferencePriceResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { TermLabel } from "@/shared/ui/TermLabel";

import { formatPrice } from "../utils/price-format";
import { priceUnitOf } from "../utils/price-unit";

/**
 * Le prix de départ du mode Simulé : un détail du moteur, avec sa date et sa source (ADR-029 D3).
 * Dans la carte des caractéristiques sur la fiche publique, dans « Données et provenance » dans
 * l'application (EXT-242).
 */
export function ReferencePriceLine({
  referencePrice,
  instrument,
  className,
}: {
  referencePrice: ReferencePriceResponse;
  instrument: { assetClass: string; currency: string; tickSize: string };
  className?: string;
}) {
  return (
    <p className={classNames("text-sm text-text-muted", className)}>
      <TermLabel label="Prix de départ" code="reference-price" /> :{" "}
      <span className="font-numeric text-text">
        {formatPrice(referencePrice.value, instrument.tickSize)} {priceUnitOf(instrument)}
      </span>{" "}
      au {formatDate(referencePrice.asOf)}. Source : {referencePrice.source}.
    </p>
  );
}
