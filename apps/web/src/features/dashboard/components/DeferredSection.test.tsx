import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createTestQueryClient, renderWithQueryClient } from "@/test/render";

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

  it("dit qu'il se charge tant qu'il attend", () => {
    neverNearTheScreen();
    const { container } = renderWithQueryClient(
      <DeferredSection>
        <p>Les widgets</p>
      </DeferredSection>,
    );

    expect(container.querySelector("[data-deferred-section='waiting']")).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  it("n'attend pas plus de 2 s une lecture du premier écran qui traîne (EXT-241)", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const observe = vi
      .spyOn(window.IntersectionObserver.prototype, "observe")
      .mockImplementation(() => undefined);
    // Une lecture du premier écran qui ne répond jamais (un 504 lent, puis ses nouvelles tentatives)
    const client = createTestQueryClient();
    void client
      .query({ queryKey: ["lecture-lente"], queryFn: () => new Promise<never>(() => undefined) })
      .catch(() => undefined);
    render(
      <QueryClientProvider client={client}>
        <DeferredSection>
          <p>Les widgets</p>
        </DeferredSection>
      </QueryClientProvider>,
    );
    expect(observe).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(observe).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("n'observe pas avant que les lectures du premier écran aient démarré (EXT-241, AUD-13)", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "setTimeout", "clearTimeout"] });
    const observe = vi
      .spyOn(window.IntersectionObserver.prototype, "observe")
      .mockImplementation(() => undefined);
    // Une carte du premier écran : sa lecture part après le premier rendu, comme dans l'application
    function FirstViewCard() {
      useQuery({ queryKey: ["premier-ecran"], queryFn: () => new Promise<never>(() => undefined) });
      return null;
    }
    renderWithQueryClient(
      <>
        <FirstViewCard />
        <DeferredSection>
          <p>Les widgets</p>
        </DeferredSection>
      </>,
    );

    act(() => {
      vi.advanceTimersToNextFrame();
      vi.advanceTimersByTime(100);
    });
    expect(observe).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
