import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { fakeQuote, quoteHandlers } from "@/test/fake-market";
import { emitRealtime } from "@/test/fake-realtime";
import { renderWithQueryClient } from "@/test/render";

import { useQuoteStore } from "../api/quote-store";
import { useLiveQuotes } from "./useLiveQuotes";

/** Compte ses rendus : un composant ne doit se redessiner que pour ses propres instruments. */
function Probe({ symbols, renders }: { symbols: string[]; renders: string[] }) {
  const { quotes } = useLiveQuotes(symbols);
  renders.push(Object.keys(quotes).sort().join(","));
  return null;
}

describe("Abonnement aux cotations (UI-06, NFR-01)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useQuoteStore.setState({ quotes: {} });
  });

  it("ne redessine un composant que pour les instruments qu'il suit", async () => {
    stubPlatform(quoteHandlers());
    const renders: string[] = [];
    renderWithQueryClient(<Probe symbols={["KO"]} renders={renders} />);
    await vi.waitFor(() => {
      expect(renders.at(-1)).toBe("KO");
    });
    const before = renders.length;

    // Une cotation d'Airbus : la fiche de Coca-Cola n'a rien à redessiner (constaté : chaque
    // cotation de chaque instrument redessinait toute la page, graphique compris)
    act(() => {
      emitRealtime(
        "/topic/quotes/AIR",
        fakeQuote({ symbol: "AIR", price: "191.00", sequence: 99 }),
      );
    });
    expect(renders.length).toBe(before);

    act(() => {
      emitRealtime("/topic/quotes/KO", fakeQuote({ symbol: "KO", price: "91.50", sequence: 99 }));
    });
    expect(renders.length).toBe(before + 1);
  });
});
