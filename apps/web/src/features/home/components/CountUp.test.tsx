import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatCount } from "../utils/format-count";
import { CountUp } from "./CountUp";

const FRAME_MS = 16;

function renderCount(top: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: top, width: 100, height: 40 }),
  );
  render(
    <div data-rev="" data-testid="bloc">
      <CountUp value={1082} format={formatCount} />
    </div>,
  );
  return screen.getByTestId("bloc");
}

async function advance(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

describe("un chiffre qui compte jusqu'à sa valeur (EXT-93)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    document.documentElement.setAttribute("data-choreography", "");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.documentElement.removeAttribute("data-choreography");
  });

  it("sous l'écran, garde sa valeur exacte, puis compte depuis 0 quand son bloc apparaît", async () => {
    const block = renderCount(2000);
    await advance(FRAME_MS * 3);
    // Avant l'apparition, la valeur exacte : une capture ou une page jamais défilée ne lit pas
    // « 0 instruments » (EXT-241, V-08)
    expect(block.textContent).toBe(formatCount(1082));

    block.setAttribute("data-in", "");
    await advance(FRAME_MS);
    const live = () => block.querySelector(".d-count__live")?.textContent ?? "";
    // La valeur exacte, invisible, garde la largeur pendant le compte : aucun décalage
    expect(block.querySelector(".d-count__room")?.textContent).toBe(formatCount(1082));
    expect(Number(live().replace(/\s/g, ""))).toBeLessThan(100);
    await advance(500);
    const midway = Number(live().replace(/\s/g, ""));
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(1082);

    await advance(1000);
    expect(block.textContent).toBe(formatCount(1082));
  });

  it("déjà à l'écran, il ne compte pas : rien ne bouge sous les yeux", async () => {
    const block = renderCount(100);
    expect(block.textContent).toBe(formatCount(1082));
    block.setAttribute("data-in", "");
    await advance(FRAME_MS * 3);
    expect(block.textContent).toBe(formatCount(1082));
  });

  it("avec moins d'animations (aucune chorégraphie), la valeur s'affiche d'emblée", async () => {
    document.documentElement.removeAttribute("data-choreography");
    const block = renderCount(2000);
    await advance(FRAME_MS * 3);
    expect(block.textContent).toBe(formatCount(1082));
  });
});
