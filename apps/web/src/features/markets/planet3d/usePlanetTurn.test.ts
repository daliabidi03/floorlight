import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { usePlanetTurn } from "./usePlanetTurn";

function simulateScreen(isTouch: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) => ({ matches: isTouch, media: query }) as MediaQueryList,
  );
}

describe("usePlanetTurn", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("sur grand écran, la planète ne fait rien attendre", () => {
    simulateScreen(false);
    expect(renderHook(() => usePlanetTurn()).result.current).toBe(true);
  });

  it("sur écran tactile, elle attend le premier geste", () => {
    simulateScreen(true);
    const { result } = renderHook(() => usePlanetTurn());
    expect(result.current).toBe(false);

    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });

    expect(result.current).toBe(true);
  });

  it("sur écran tactile, sans geste, elle arrive après quelques secondes", () => {
    vi.useFakeTimers();
    simulateScreen(true);
    const { result } = renderHook(() => usePlanetTurn());

    act(() => {
      vi.advanceTimersByTime(4_999);
    });
    expect(result.current).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe(true);
  });
});
