import { useState } from "react";

import type { OrderBookResponse } from "@/shared/lib/api/generated/market-engine";
import { classNames } from "@/shared/lib/class-names";
import { formatPlainNumber } from "@/shared/i18n/format";
import { formatPrice } from "@/features/markets/utils/price-format";

import { Button } from "@/shared/ui/Button";

import { ladderRows, SHOWN_LEVELS } from "../utils/order-book";

const CELL = "px-3 py-1.5 text-right font-numeric";

/**
 * L'échelle du carnet (EXT-75) : achat, prix, vente. Une barre derrière chaque quantité dit la
 * profondeur jusqu'à ce prix ; le sens se lit aussi dans la colonne, jamais par la seule couleur.
 */
export function OrderBookLadder({ book }: { book: OrderBookResponse }) {
  const [areAllShown, setAllShown] = useState(false);
  const allRows = ladderRows(book);
  const rows = areAllShown ? allRows : allRows.filter((row) => row.rank < SHOWN_LEVELS);
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[18rem] border-collapse text-sm">
        <caption className="sr-only">
          Carnet d'ordres simulé de {book.symbol} : quantités à l'achat et à la vente, par prix
        </caption>
        <thead>
          <tr className="border-b border-border text-text-muted">
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Achat
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Prix ({book.currency})
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              Vente
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const isAsk = row.sellQuantity !== null;
            const bar = `${String(Math.round(row.depthShare * 100))}%`;
            return (
              <tr
                key={row.key}
                className={classNames(
                  // La fourchette sépare les vendeurs (au-dessus) des acheteurs
                  isAsk && rows[index + 1]?.sellQuantity === null && "border-b-2 border-border",
                )}
              >
                <td className={`${CELL} relative text-gain-text`}>
                  {row.buyQuantity !== null && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0.5 right-0 rounded-l-sm bg-gain/15"
                        style={{ width: bar }}
                      />
                      <span className="relative">{formatPlainNumber(row.buyQuantity, 0)}</span>
                    </>
                  )}
                </td>
                <th scope="row" className={`${CELL} font-normal text-text`}>
                  {formatPrice(row.price, book.tickSize)}
                </th>
                <td className={`${CELL} relative text-loss-text`}>
                  {row.sellQuantity !== null && (
                    <>
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0.5 left-0 rounded-r-sm bg-loss/15"
                        style={{ width: bar }}
                      />
                      <span className="relative">{formatPlainNumber(row.sellQuantity, 0)}</span>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {allRows.length > rows.length && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 w-full"
          onClick={() => {
            setAllShown(true);
          }}
        >
          Voir tous les prix
        </Button>
      )}
      <p className="mt-2 text-xs text-text-muted">
        Achat : ce que les acheteurs prennent jusqu'à ce prix si vous vendez. Vente : ce que les
        vendeurs offrent jusqu'à ce prix si vous achetez.
      </p>
    </div>
  );
}
