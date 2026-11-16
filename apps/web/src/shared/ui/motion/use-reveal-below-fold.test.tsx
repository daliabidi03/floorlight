import { render, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useRevealBelowFold } from "./use-reveal-below-fold";

function Section() {
  const element = useRef<HTMLElement>(null);
  useRevealBelowFold(element);
  return <section ref={element}>Contenu</section>;
}

describe("apparition section par section (EXT-109)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ne touche jamais une section visible à l'ouverture", () => {
    const { container } = render(<Section />);

    expect(container.querySelector("section")).not.toHaveAttribute("data-reveal");
  });

  it("une section sous le premier écran attend d'être en vue, puis apparaît", async () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      top: window.innerHeight + 200,
    } as DOMRect);
    // Pas encore en vue : l'observateur n'a rien annoncé
    const observe = vi
      .spyOn(window.IntersectionObserver.prototype, "observe")
      .mockImplementation(() => undefined);
    const waiting = render(<Section />).container.querySelector("section");
    expect(waiting).toHaveAttribute("data-reveal", "pending");

    // En vue (l'observateur de test/setup.ts annonce chaque élément visible)
    observe.mockRestore();
    const shown = render(<Section />).container.querySelector("section");
    await waitFor(() => {
      expect(shown).toHaveAttribute("data-reveal", "shown");
    });
  });

  it("avec moins d'animations, rien n'est jamais caché", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) => ({ matches: query.includes("reduce"), media: query }) as MediaQueryList,
    );
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      top: window.innerHeight + 200,
    } as DOMRect);

    const { container } = render(<Section />);

    expect(container.querySelector("section")).not.toHaveAttribute("data-reveal");
  });
});
