import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { useIsDashboardPeriodInLink } from "./useDashboardPeriod";

function at(path: string) {
  return ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  );
}

describe("la période nommée par le lien (EXT-241, AUD-13)", () => {
  it("sans « ?periode= », la période par défaut ne demande pas la courbe tout de suite", () => {
    const { result } = renderHook(() => useIsDashboardPeriodInLink(), {
      wrapper: at("/dashboard"),
    });
    expect(result.current).toBe(false);
  });

  it("avec « ?periode= », le lien nomme la courbe", () => {
    const { result } = renderHook(() => useIsDashboardPeriodInLink(), {
      wrapper: at("/dashboard?periode=1M"),
    });
    expect(result.current).toBe(true);
  });
});
