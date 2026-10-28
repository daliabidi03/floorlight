import { formatPrice } from "@/features/markets/utils/price-format";
import { formatRate } from "@/shared/i18n/format";
import type { ProtectionResponse } from "@/shared/lib/api/generated/core-api";

/**
 * « Stop 95,00 · Objectif 120,00 · Suiveur 5,0 % (seuil 104,50) », aux décimales du pas de
 * cotation ; « Aucune » sans protection.
 */
export function ProtectionSummary({
  protection,
  tickSize,
}: {
  protection: ProtectionResponse | undefined;
  tickSize: string;
}) {
  if (protection === undefined) {
    return <span className="text-text-muted">Aucune</span>;
  }
  const parts = [
    protection.stopLossPrice === null
      ? null
      : `Stop ${formatPrice(protection.stopLossPrice, tickSize)}`,
    protection.takeProfitPrice === null
      ? null
      : `Objectif ${formatPrice(protection.takeProfitPrice, tickSize)}`,
    protection.trailingPercent === null
      ? null
      : `Suiveur ${formatRate(protection.trailingPercent, 1)}${
          protection.trailingStopPrice === null
            ? ""
            : ` (seuil ${formatPrice(protection.trailingStopPrice, tickSize)})`
        }`,
  ].filter((part) => part !== null);
  return (
    <span className="flex flex-col">
      <span className="whitespace-nowrap">{parts.join(" · ")}</span>
      {protection.status === "WAITING_FOR_POSITION" && (
        <span className="text-xs text-text-muted">Active dès l'exécution de l'achat</span>
      )}
    </span>
  );
}
