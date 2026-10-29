import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MaskReveal } from "./MaskReveal";
import { MotionProvider } from "./MotionProvider";
import { Parallax } from "./Parallax";
import { ScrollZoom } from "./ScrollZoom";

// La préférence « moins d'animations » est simulée test par test
const motionPreference = vi.hoisted(() => ({ isReduced: false }));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useReducedMotion: () => motionPreference.isReduced,
}));

describe("mouvement éditorial de la page d'accueil (ADR-015)", () => {
  beforeEach(() => {
    motionPreference.isReduced = false;
  });

  it("un titre révélé par masque est lu en entier, une seule fois", () => {
    render(
      <MotionProvider>
        <MaskReveal as="h2" text="Le prix d'une action" isImmediate />
      </MotionProvider>,
    );

    const heading = screen.getByRole("heading", { level: 2 });
    expect(heading).toHaveAccessibleName("Le prix d'une action");
    // Les mots animés, chacun dans son masque, sont cachés aux lecteurs d'écran
    const animated = heading.querySelector("[aria-hidden='true']");
    expect(animated?.querySelectorAll(".overflow-hidden")).toHaveLength(4);
    expect(animated?.textContent).toBe("Le prix d'une action");
  });

  function scrollEffects() {
    return render(
      <MotionProvider>
        <Parallax>
          <p>bloc</p>
        </Parallax>
        <ScrollZoom>
          <p>carte</p>
        </ScrollZoom>
      </MotionProvider>,
    ).container.querySelectorAll<HTMLElement>(":scope > div");
  }

  it("parallaxe et zoom : une transformation pendant le défilement", () => {
    const [parallax, zoom] = Array.from(scrollEffects());

    expect(parallax?.style.transform).toContain("translateY");
    expect(zoom?.style.transform).toContain("scale");
  });

  it("parallaxe et zoom : aucune transformation avec moins d'animations", () => {
    motionPreference.isReduced = true;

    const [still, unscaled] = Array.from(scrollEffects());

    expect(still?.style.transform).toBe("");
    expect(unscaled?.style.transform).toBe("");
  });
});
