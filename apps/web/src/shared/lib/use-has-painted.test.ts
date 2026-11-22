import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useHasPainted } from "./use-has-painted";

describe("après le premier affichage (EXT-233)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("devient vrai après une image et la fin de la tâche en cours, pas avant", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "setTimeout"] });
    const { result } = renderHook(() => useHasPainted());
    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(result.current).toBe(false);
    act(() => {
      vi.runOnlyPendingTimers();
    });
    expect(result.current).toBe(true);
  });
});
