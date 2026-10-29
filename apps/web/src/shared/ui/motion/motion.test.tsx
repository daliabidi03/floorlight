import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatAmount } from "@/shared/i18n/currencies";

import { AnimatedNumber } from "./AnimatedNumber";
import { ChartReveal } from "./ChartReveal";
import { MotionProvider } from "./MotionProvider";
import { PriceFlash } from "./PriceFlash";
import { Reveal } from "./Reveal";
import { Stagger, StaggerItem } from "./Stagger";

// La préférence « moins d'animations » est simulée test par test
const motionPreference = vi.hoisted(() => ({ isReduced: false }));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useReducedMotion: () => motionPreference.isReduced,
}));

const usd = (value: string) => formatAmount(value, "USD");

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

describe("système de mouvement (docs/02 §8 bis)", () => {
  beforeEach(() => {
    motionPreference.isReduced = false;
  });

  it("le compteur finit toujours sur la valeur exacte de l'API, et ne lit qu'elle", async () => {
    const { container, rerender } = render(
      <MotionProvider>
        <AnimatedNumber value="99983.14" format={usd} decimals={2} isCountingFromZero />
      </MotionProvider>,
    );
    const shown = container.querySelector("[aria-hidden='true']");
    await waitFor(() => {
      expect(normalized(shown?.textContent ?? null)).toBe("99 983,14 USD");
    });
    // Les lecteurs d'écran n'entendent jamais les chiffres qui défilent, seulement la valeur
    expect(normalized(screen.getByText(/USD/, { selector: ".sr-only" }).textContent)).toBe(
      "99 983,14 USD",
    );

    rerender(
      <MotionProvider>
        <AnimatedNumber value="100250.50" format={usd} decimals={2} isCountingFromZero />
      </MotionProvider>,
    );
    await waitFor(() => {
      expect(normalized(shown?.textContent ?? null)).toBe("100 250,50 USD");
    });
  });

  it("avec moins d'animations, le compteur change d'un coup", () => {
    motionPreference.isReduced = true;
    const { container } = render(
      <MotionProvider>
        <AnimatedNumber value="1500" format={usd} decimals={2} isCountingFromZero />
      </MotionProvider>,
    );
    expect(normalized(container.querySelector("[aria-hidden='true']")?.textContent ?? null)).toBe(
      "1 500,00 USD",
    );
  });

  it("un bloc qui apparaît reste à sa place et finit visible, mouvement réduit ou non", async () => {
    for (const isReduced of [false, true]) {
      motionPreference.isReduced = isReduced;
      const { unmount } = render(
        <MotionProvider>
          <Reveal>
            <p>Valeur du portefeuille</p>
          </Reveal>
          <Stagger as="ul" label="Widgets">
            <StaggerItem as="li">Performance</StaggerItem>
            <StaggerItem as="li">Risque</StaggerItem>
          </Stagger>
          <ChartReveal className="h-40">
            <p>Graphique</p>
          </ChartReveal>
        </MotionProvider>,
      );
      await waitFor(() => {
        expect(screen.getByText("Valeur du portefeuille").parentElement).toHaveStyle({
          opacity: "1",
        });
      });
      expect(screen.getByRole("list", { name: "Widgets" })).toBeInTheDocument();
      expect(screen.getAllByRole("listitem")).toHaveLength(2);
      expect(screen.getByText("Graphique").parentElement).toHaveClass("h-40");
      unmount();
    }
  });

  it("le flash d'un prix suit le sens du mouvement, et rien quand le prix n'a pas bougé", () => {
    const { rerender } = render(
      <PriceFlash move="up" token={1}>
        91,30
      </PriceFlash>,
    );
    expect(screen.getByText("91,30")).toHaveClass("animate-flash-up");
    rerender(
      <PriceFlash move="down" token={2}>
        91,20
      </PriceFlash>,
    );
    expect(screen.getByText("91,20")).toHaveClass("animate-flash-down");
    rerender(
      <PriceFlash move="unchanged" token={3}>
        91,20
      </PriceFlash>,
    );
    expect(screen.getByText("91,20")).not.toHaveClass("animate-flash-down");
  });
});
