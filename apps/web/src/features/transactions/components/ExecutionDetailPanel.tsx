import { ORDER_TYPE_LABELS, SIDE_LABELS, SOURCE_LABELS } from "@/features/trading/utils/labels";
import { formatDateTime, formatNumber, formatPlainNumber } from "@/shared/i18n/format";
import type { ExecutionHistoryItemResponse } from "@/shared/lib/api/generated/core-api";
import { usePreferencesStore } from "@/shared/lib/preferences-store";
import { SidePanel } from "@/shared/ui/SidePanel";

/** Au plus de décimales d'un prix ou de frais, comme dans le registre. */
const MAX_DECIMALS = 6;

/**
 * Le détail d'une exécution (EXT-231), dans un panneau latéral : chaque champ que renvoie le
 * serveur, identifiants compris (exécution, ordre, portefeuille), sans quitter le registre.
 */
export function ExecutionDetailPanel({
  item,
  portfolioName,
  onClose,
}: {
  item: ExecutionHistoryItemResponse | null;
  portfolioName: string | null;
  onClose: () => void;
}) {
  const timezone = usePreferencesStore((state) => state.timezone);
  const money = (value: string) =>
    item === null ? "" : `${formatNumber(value, 2, MAX_DECIMALS)} ${item.currency}`;
  const fields =
    item === null
      ? []
      : [
          { label: "Exécutée le", value: formatDateTime(item.executedAt, timezone) },
          { label: "Instrument", value: item.symbol },
          { label: "Sens", value: SIDE_LABELS[item.side] },
          { label: "Type d'ordre", value: ORDER_TYPE_LABELS[item.orderType] },
          { label: "Origine", value: SOURCE_LABELS[item.source] },
          { label: "Quantité", value: formatPlainNumber(item.quantity, 8) },
          { label: "Prix", value: money(item.price) },
          { label: "Montant", value: money(item.notional) },
          { label: "Frais", value: money(item.commission) },
          { label: "Devise de cotation", value: item.currency },
          { label: "Portefeuille", value: portfolioName ?? "—" },
          { label: "Identifiant de l'exécution", value: item.executionId },
          { label: "Identifiant de l'ordre", value: item.orderId },
          { label: "Identifiant du portefeuille", value: item.portfolioId },
        ];
  return (
    <SidePanel
      open={item !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
      title="Détail de l'exécution"
      description="Tous les champs que le serveur renvoie pour cette exécution."
    >
      <dl className="flex flex-col divide-y divide-border">
        {fields.map((field) => (
          <div key={field.label} className="flex flex-col gap-0.5 py-2.5">
            <dt className="text-sm text-text-muted">{field.label}</dt>
            <dd className="font-numeric text-sm break-all text-text">{field.value}</dd>
          </div>
        ))}
      </dl>
    </SidePanel>
  );
}
