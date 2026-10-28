import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fakeQuote } from "@/test/fake-market";

import { createQuoteBatcher, QUOTE_BATCH_DELAY_MS } from "./quote-batch";

describe("regroupement des cotations (NFR-01)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("applique d'un coup les cotations d'un même tick, une seule fois", () => {
    const apply = vi.fn();
    const batcher = createQuoteBatcher(apply);
    const ko = fakeQuote({ symbol: "KO" });
    const air = fakeQuote({ symbol: "AIR" });

    batcher.add(ko);
    batcher.add(air);
    vi.advanceTimersByTime(QUOTE_BATCH_DELAY_MS - 1);
    expect(apply).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith([ko, air]);
  });

  it("recommence un lot après chaque envoi", () => {
    const apply = vi.fn();
    const batcher = createQuoteBatcher(apply);

    batcher.add(fakeQuote({ sequence: 1 }));
    vi.advanceTimersByTime(QUOTE_BATCH_DELAY_MS);
    batcher.add(fakeQuote({ sequence: 2 }));
    vi.advanceTimersByTime(QUOTE_BATCH_DELAY_MS);

    expect(apply).toHaveBeenCalledTimes(2);
  });

  it("n'applique rien après l'arrêt de l'abonnement", () => {
    const apply = vi.fn();
    const batcher = createQuoteBatcher(apply);

    batcher.add(fakeQuote());
    batcher.cancel();
    vi.advanceTimersByTime(QUOTE_BATCH_DELAY_MS);

    expect(apply).not.toHaveBeenCalled();
  });
});
