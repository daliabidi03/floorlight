import type { OrderResponse } from "@/shared/lib/api/generated/core-api";
import { SelectField } from "@/shared/ui/SelectField";

import { chartOrderLabel } from "../utils/chart-order";

/** Ce que fait un clic sur le graphique : préparer un ordre, ou déplacer un ordre en attente. */
export const NEW_ORDER = "";

/**
 * L'ordre depuis le graphique (EXT-244) : un clic donne le cours, le ticket ou la fenêtre
 * « Modifier » le reprend, et rien ne part sans validation. Au clavier, les mêmes cours se tapent
 * dans le ticket et dans la liste des ordres.
 */
export function ChartOrderTools({
  orders,
  target,
  onTargetChange,
}: {
  orders: OrderResponse[];
  target: string;
  onTargetChange: (orderId: string) => void;
}) {
  return (
    <div className="mb-2 flex flex-wrap items-end gap-x-4 gap-y-2">
      {orders.length > 0 && (
        <SelectField
          label="Un clic sur le graphique sert à"
          value={target}
          options={[
            { value: NEW_ORDER, label: "préparer un nouvel ordre" },
            ...orders.map((order) => ({
              value: order.id,
              label: `déplacer : ${chartOrderLabel(order)}`,
            })),
          ]}
          onChange={(event) => {
            onTargetChange(event.target.value);
          }}
        />
      )}
      <p className="text-sm text-text-muted">
        {target === NEW_ORDER
          ? "Cliquez à un cours : il devient la limite de votre ticket. Rien n'est envoyé."
          : "Cliquez au nouveau cours : vous confirmez avant l'envoi."}
      </p>
    </div>
  );
}
