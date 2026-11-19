import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { APPROACH_PX, DeferredWidgets } from "./DeferredWidgets";

describe("les widgets sous un tableau de bord sans portefeuille (NFR-01)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ne se chargent qu'en arrivant à l'écran, sans avance", () => {
    expect(APPROACH_PX).toBe(0);
    vi.spyOn(window.IntersectionObserver.prototype, "observe").mockImplementation(() => undefined);
    render(
      <DeferredWidgets>
        <p>Calendrier économique</p>
      </DeferredWidgets>,
    );

    expect(screen.queryByText("Calendrier économique")).toBeNull();
  });
});
