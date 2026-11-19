import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/render";

import { DeferredSection } from "./DeferredSection";

/** Le bloc n'approche jamais de l'écran : l'observateur de test/setup.ts ne l'annonce pas. */
function neverNearTheScreen() {
  vi.spyOn(window.IntersectionObserver.prototype, "observe").mockImplementation(() => undefined);
}

describe("un bloc différé (NFR-01)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("attend d'approcher de l'écran avant de se rendre", () => {
    neverNearTheScreen();
    renderWithQueryClient(
      <DeferredSection>
        <p>Les widgets</p>
      </DeferredSection>,
    );

    expect(screen.queryByText("Les widgets")).toBeNull();
  });

  it("se rend tout de suite quand le lien le demande (?onglet=widgets)", () => {
    neverNearTheScreen();
    renderWithQueryClient(
      <DeferredSection isRequested>
        <p>Les widgets</p>
      </DeferredSection>,
    );

    expect(screen.getByText("Les widgets")).toBeVisible();
  });
});
