import { useState } from "react";

import { formatNumber } from "@/shared/i18n/format";
import type {
  OrderSide,
  ScenarioOrderRequest,
  ScenarioRunResponse,
} from "@/shared/lib/api/generated/market-engine";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { SegmentedControl } from "@/shared/ui/SegmentedControl";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";

const SIDES: { value: OrderSide; label: string }[] = [
  { value: "BUY", label: "Acheter" },
  { value: "SELL", label: "Vendre" },
];
const QUANTITY_PATTERN = /^\d+$/;

interface ScenarioOrderFormProps {
  run: ScenarioRunResponse;
  isMoving: boolean;
  onOrder: (request: ScenarioOrderRequest) => void;
  onCancel: () => void;
}

/**
 * Passer un ordre au marché dans la partie : il attend l'ouverture de la séance suivante. Le
 * serveur refuse une vente de plus que ce qui est détenu, et ramène un achat aux liquidités.
 */
export function ScenarioOrderForm({ run, isMoving, onOrder, onCancel }: ScenarioOrderFormProps) {
  const assets = run.scenario.assets;
  const [asset, setAsset] = useState(assets[0]?.code ?? "");
  const [side, setSide] = useState<OrderSide>("SELL");
  const [quantityText, setQuantityText] = useState("");
  const quantity = QUANTITY_PATTERN.test(quantityText) ? Number(quantityText) : 0;
  const held = run.positions.find((position) => position.asset === asset)?.quantity ?? "0";
  const nameOf = (code: string) => assets.find((item) => item.code === code)?.name ?? code;
  return (
    <Card title="Vos ordres" headingLevel={2}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (quantity > 0) {
            onOrder({ asset, side, quantity });
            setQuantityText("");
          }
        }}
      >
        <SelectField
          label="Actif"
          value={asset}
          options={assets.map((item) => ({ value: item.code, label: item.name }))}
          onChange={(event) => {
            setAsset(event.target.value);
          }}
        />
        <SegmentedControl label="Sens" value={side} options={SIDES} onChange={setSide} />
        <TextField
          label="Quantité"
          inputMode="numeric"
          value={quantityText}
          hint={`Vous en détenez ${formatNumber(Number(held), 0)}.`}
          error={
            quantityText !== "" && quantity === 0
              ? "Un nombre entier d'unités, au moins 1."
              : undefined
          }
          onChange={(event) => {
            setQuantityText(event.target.value.trim());
          }}
        />
        <div>
          <Button type="submit" disabled={isMoving || quantity === 0}>
            Ajouter l&apos;ordre
          </Button>
        </div>
      </form>
      <div className="mt-5 flex flex-col gap-2">
        <h3 className="text-sm font-medium">En attente de la séance suivante</h3>
        {run.pending.length === 0 ? (
          <p className="text-sm text-text-muted">Aucun ordre en attente.</p>
        ) : (
          <>
            <ul className="flex flex-col gap-1 text-sm" aria-label="Ordres en attente">
              {run.pending.map((order, index) => (
                <li key={`${order.asset}-${order.side}-${String(index)}`}>
                  {order.side === "BUY" ? "Achat" : "Vente"} de{" "}
                  {formatNumber(Number(order.quantity), 0)} {nameOf(order.asset)}
                </li>
              ))}
            </ul>
            <div>
              <Button variant="secondary" size="sm" onClick={onCancel} disabled={isMoving}>
                Annuler les ordres en attente
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
