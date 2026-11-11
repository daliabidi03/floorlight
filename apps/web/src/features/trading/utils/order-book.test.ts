import { describe, expect, it } from "vitest";

import { fakeOrderBook } from "@/test/fake-trading";

import { bookTakeaway, depthCurves, formatModelPrice, ladderRows, spreadRatio } from "./order-book";

describe("carnet d'ordres simulé (EXT-75)", () => {
  it("range les vendeurs du plus cher au moins cher, puis les acheteurs", () => {
    const rows = ladderRows(fakeOrderBook());

    expect(rows.map((row) => row.price)).toEqual([
      "100.09",
      "100.07",
      "100.05",
      "100.03",
      "99.97",
      "99.95",
    ]);
    expect(rows[0]).toMatchObject({ sellQuantity: "3490", buyQuantity: null, depthShare: 1 });
    expect(rows.at(-1)).toMatchObject({ buyQuantity: "953", sellQuantity: null });
    expect(rows.at(-1)?.depthShare).toBeCloseTo(992 / 6702);
  });

  it("dit la fourchette et jusqu'où un gros achat ferait monter le prix", () => {
    const book = fakeOrderBook();

    expect(spreadRatio(book)).toBeCloseTo(0.0005);
    expect(formatModelPrice(book.bid, book.tickSize)).toBe("99,975");
    expect(bookTakeaway(book).replace(/\s/g, " ")).toBe(
      "fourchette de 0,05 USD (0,05 % du prix) ; acheter 6 702 titres ferait monter le prix jusqu'à 100,09 USD, 0,09 % au-dessus du dernier cours.",
    );
    expect(depthCurves(book).asks.at(-1)).toEqual({ price: 100.09, cumulative: 6702 });
  });

  it("sans profondeur, ne parle que de la fourchette", () => {
    expect(bookTakeaway(fakeOrderBook({ asks: [], bids: [] }))).toContain(
      "le modèle n'a pas d'impact à montrer",
    );
  });
});
