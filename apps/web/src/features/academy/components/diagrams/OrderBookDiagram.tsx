import type { LessonDiagramResponse } from "@/shared/lib/api/generated/core-api";
import { formatNumber } from "@/shared/i18n/format";
import { RangeField } from "@/shared/ui/RangeField";

import { useDiagramValues } from "../../hooks/useDiagramValues";
import { marketBuyFill } from "../../utils/diagram-formulas";
import { amountText } from "../../utils/diagram-text";
import { DiagramFrame } from "./DiagramFrame";

const ASK_LEVELS = [1, 2, 3];
const BID_LEVELS = [1, 2];
const QUANTITY_STEP = 50;

/** F-EDU-01 : un achat au marché prend les vendeurs du moins cher au plus cher. */
export function OrderBookDiagram({ diagram }: { diagram: LessonDiagramResponse }) {
  const { values, setValue, reset, isChanged } = useDiagramValues(diagram.parameters);
  const currency = diagram.currency;
  const asks = ASK_LEVELS.map((level) => ({
    price: values[`askPrice${String(level)}`] ?? 0,
    quantity: values[`askQuantity${String(level)}`] ?? 0,
  }));
  const bids = BID_LEVELS.map((level) => ({
    price: values[`bidPrice${String(level)}`] ?? 0,
    quantity: values[`bidQuantity${String(level)}`] ?? 0,
  }));
  const buyQuantity = values.buyQuantity ?? 0;
  const fill = marketBuyFill(asks, buyQuantity);
  const offered = asks.reduce((sum, level) => sum + level.quantity, 0);
  return (
    <DiagramFrame
      caption={diagram.caption}
      isChanged={isChanged}
      onReset={reset}
      controls={
        <RangeField
          label="Quantité à acheter tout de suite"
          value={buyQuantity}
          min={0}
          max={offered + QUANTITY_STEP * 4}
          step={QUANTITY_STEP}
          onChange={(value) => {
            setValue("buyQuantity", value);
          }}
          valueText={`${formatNumber(String(buyQuantity), 0)} actions`}
        />
      }
      figure={
        <table className="w-full text-sm">
          <caption className="sr-only">Carnet d'ordres et part prise par l'achat</caption>
          <thead>
            <tr className="text-left text-text-muted">
              <th scope="col" className="py-1 font-medium">
                Côté
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Prix
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Quantité
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Prise par l'achat
              </th>
            </tr>
          </thead>
          <tbody className="font-numeric">
            {[...fill.levels].reverse().map((level) => (
              <tr key={`vendeur-${String(level.price)}`} className="border-t border-border">
                <th scope="row" className="py-1 text-left font-sans font-normal text-loss-text">
                  Vendeur
                </th>
                <td className="py-1 text-right">{amountText(level.price, currency)}</td>
                <td className="py-1 text-right">{formatNumber(String(level.quantity), 0)}</td>
                <td className="py-1 text-right font-medium">
                  {level.taken > 0 ? formatNumber(String(level.taken), 0) : "—"}
                </td>
              </tr>
            ))}
            {bids.map((level) => (
              <tr key={`acheteur-${String(level.price)}`} className="border-t border-border">
                <th scope="row" className="py-1 text-left font-sans font-normal text-gain-text">
                  Acheteur
                </th>
                <td className="py-1 text-right">{amountText(level.price, currency)}</td>
                <td className="py-1 text-right">{formatNumber(String(level.quantity), 0)}</td>
                <td className="py-1 text-right">—</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      results={[
        { label: "Quantité achetée", value: `${formatNumber(String(fill.filled), 0)} actions` },
        {
          label: "Prix moyen payé",
          value: fill.averagePrice === null ? "—" : amountText(fill.averagePrice, currency, 3),
        },
        { label: "Montant payé", value: amountText(fill.cost, currency) },
        {
          label: "Dernier cours après l'achat",
          value: fill.lastPrice === null ? "Inchangé" : amountText(fill.lastPrice, currency),
        },
        ...(fill.unfilled > 0
          ? [
              {
                label: "Faute de vendeurs, reste à acheter",
                value: `${formatNumber(String(fill.unfilled), 0)} actions`,
                tone: "loss" as const,
              },
            ]
          : []),
      ]}
    />
  );
}
