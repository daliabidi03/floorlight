import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { PhoneFolded } from "./PhoneFolded";

describe("des filtres repliés sur un téléphone", () => {
  it("dit combien de filtres sont choisis et s'ouvre au bouton", async () => {
    render(
      <PhoneFolded activeCount={2}>
        <p>Les filtres</p>
      </PhoneFolded>,
    );
    const toggle = screen.getByRole("button", { name: "Filtres (2)" });
    const panel = document.getElementById(toggle.getAttribute("aria-controls") ?? "");

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    // Replié sous 768 px seulement : la règle est une classe de largeur, pas un retrait du contenu
    expect(panel).toHaveClass("max-md:hidden");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(panel).not.toHaveClass("max-md:hidden");
    expect(screen.getByText("Les filtres")).toBeInTheDocument();
  });

  it("sans filtre choisi, le bouton ne montre pas de nombre", () => {
    render(
      <PhoneFolded activeCount={0}>
        <p>Les filtres</p>
      </PhoneFolded>,
    );

    expect(screen.getByRole("button", { name: "Filtres" })).toBeInTheDocument();
  });
});
