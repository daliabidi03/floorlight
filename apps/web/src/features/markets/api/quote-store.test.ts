import { describe, expect, it } from "vitest";

import { fakeQuote } from "@/test/fake-market";

import { useQuoteStore } from "./quote-store";

const { applyQuotes } = useQuoteStore.getState();

describe("dernières cotations reçues", () => {
  it("garde une cotation plus récente et note le sens du mouvement", () => {
    applyQuotes([fakeQuote({ price: "91.41", sequence: 1, generatedAt: "2026-10-27T14:00:00Z" })]);
    applyQuotes([fakeQuote({ price: "91.39", sequence: 2, generatedAt: "2026-10-27T14:00:01Z" })]);

    const live = useQuoteStore.getState().quotes.KO;
    expect(live?.quote.price).toBe("91.39");
    expect(live?.move).toBe("down");
  });

  it("ignore une cotation plus ancienne arrivée en retard", () => {
    applyQuotes([fakeQuote({ price: "91.50", sequence: 5, generatedAt: "2026-10-27T14:00:05Z" })]);
    applyQuotes([fakeQuote({ price: "91.00", sequence: 4, generatedAt: "2026-10-27T14:00:04Z" })]);

    expect(useQuoteStore.getState().quotes.KO?.quote.price).toBe("91.50");
  });

  it("accepte une cotation plus récente même si sa séquence est repartie de zéro (fil redémarré)", () => {
    applyQuotes([
      fakeQuote({ price: "91.50", sequence: 900, generatedAt: "2026-10-27T14:00:05Z" }),
    ]);
    applyQuotes([fakeQuote({ price: "91.60", sequence: 1, generatedAt: "2026-10-27T14:00:06Z" })]);

    expect(useQuoteStore.getState().quotes.KO?.quote.price).toBe("91.60");
    expect(useQuoteStore.getState().quotes.KO?.move).toBe("up");
  });

  it("garde la plus récente de chaque instrument dans un lot reçu dans le désordre", () => {
    applyQuotes([
      fakeQuote({ price: "92.00", sequence: 11, generatedAt: "2026-10-27T14:00:11Z" }),
      fakeQuote({ price: "91.90", sequence: 10, generatedAt: "2026-10-27T14:00:10Z" }),
      fakeQuote({
        symbol: "AIR",
        price: "192.74",
        sequence: 10,
        generatedAt: "2026-10-27T14:00:10Z",
      }),
    ]);

    expect(useQuoteStore.getState().quotes.KO?.quote.price).toBe("92.00");
    expect(useQuoteStore.getState().quotes.AIR?.quote.price).toBe("192.74");
  });
});
