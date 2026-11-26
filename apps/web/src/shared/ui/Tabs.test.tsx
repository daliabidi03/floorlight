import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";

import { type TabItem, Tabs } from "./Tabs";

type Period = "day" | "week" | "month" | "year";

const ITEMS: TabItem<Period>[] = [
  { value: "day", label: "Jour", content: <p>Séance du jour</p> },
  { value: "week", label: "Semaine", content: <p>Cinq séances</p> },
  { value: "month", label: "Mois", content: <p>Vingt séances</p> },
  { value: "year", label: "Année", content: <p>252 séances</p> },
];

/** Chaque onglet mesure 100 px ; la rangée en montre 150 (jsdom ne calcule aucune mise en page). */
const TAB_WIDTH_PX = 100;
const ROW_WIDTH_PX = 150;

function tabIndexOf(element: HTMLElement): number {
  return ITEMS.findIndex((item) => item.label === element.textContent);
}

describe("Tabs", () => {
  let scrolledIntoView: MockInstance<Element["scrollIntoView"]>;

  beforeEach(() => {
    scrolledIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (
      this: HTMLElement,
    ) {
      return Math.max(tabIndexOf(this), 0) * TAB_WIDTH_PX;
    });
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(TAB_WIDTH_PX);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(ROW_WIDTH_PX);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ne monte que l'onglet ouvert et se parcourt aux flèches", async () => {
    const user = userEvent.setup();
    render(<Tabs label="Période" items={ITEMS} />);

    expect(screen.getByRole("tablist", { name: "Période" })).toBeInTheDocument();
    expect(screen.getByText("Séance du jour")).toBeInTheDocument();
    expect(screen.queryByText("Cinq séances")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Jour" }));
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: "Semaine" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Cinq séances")).toBeInTheDocument();
  });

  it("dit qu'il reste des onglets à voir par un fondu au bord, visible sur tout fond (EXT-241, partie D)", () => {
    // Quatre onglets plus larges que leur rangée, au début du défilement
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(4 * TAB_WIDTH_PX);

    render(<Tabs label="Période" items={ITEMS} />);

    expect(screen.getByRole("tablist", { name: "Période" })).toHaveAttribute(
      "data-hidden-tabs",
      "droite",
    );
  });

  it("ramène l'onglet ouvert dans sa rangée sans jamais faire défiler la page", () => {
    const scrolledTo = vi.spyOn(Element.prototype, "scrollLeft", "set");

    render(<Tabs label="Période" items={ITEMS} value="year" />);

    // Parcours réel du 08/11/2026 : monté sous l'écran, l'onglet ouvert faisait descendre l'accueil
    expect(scrolledIntoView).not.toHaveBeenCalled();
    // « Année » commence à 300 px et finit à 400 px : la rangée de 150 px défile de 250 px
    expect(scrolledTo).toHaveBeenCalledWith(3 * TAB_WIDTH_PX + TAB_WIDTH_PX - ROW_WIDTH_PX);
  });

  it("ne touche pas à la rangée quand l'onglet ouvert y est déjà visible", () => {
    const scrolledTo = vi.spyOn(Element.prototype, "scrollLeft", "set");

    render(<Tabs label="Période" items={ITEMS} value="day" />);

    expect(scrolledTo).not.toHaveBeenCalled();
    expect(scrolledIntoView).not.toHaveBeenCalled();
  });
});
