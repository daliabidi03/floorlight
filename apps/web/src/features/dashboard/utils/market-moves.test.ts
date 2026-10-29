import { describe, expect, it } from "vitest";

import type { LiveQuote } from "@/features/markets/api/quote-store";
import { fakeQuote } from "@/test/fake-market";

import { strongestMoves } from "./market-moves";

function live(symbol: string, changeRatio: string): LiveQuote {
  return { quote: fakeQuote({ symbol, changeRatio }), move: "unchanged" };
}

describe("plus fortes variations", () => {
  it("classe par ampleur, baisses comprises, et garde l'ordre des symboles à égalité", () => {
    const quotes = {
      KO: live("KO", "0.004"),
      AIR: live("AIR", "-0.031"),
      GC: live("GC", "0.012"),
      IBM: live("IBM", "-0.012"),
    };

    expect(strongestMoves(quotes, 3).map((move) => move.quote.symbol)).toEqual([
      "AIR",
      "GC",
      "IBM",
    ]);
  });
});
