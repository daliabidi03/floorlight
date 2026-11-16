import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RolesBand } from "./RolesBand";

describe("Quatre profils, une seule salle (EXT-128)", () => {
  it("montre chaque profil avec la vraie capture de son tableau de bord et trois verbes", () => {
    render(<RolesBand />);

    const band = screen.getByRole("region", { name: "Quatre profils, une seule salle" });
    const profiles = within(within(band).getByRole("list", { name: "Les quatre profils" }))
      .getAllByRole("listitem")
      .filter((item) => item.parentElement?.getAttribute("aria-label") === "Les quatre profils");
    expect(profiles.map((profile) => within(profile).getByRole("heading").textContent)).toEqual([
      "Apprenant",
      "Formateur",
      "Analyste",
      "Administrateur",
    ]);
    for (const profile of profiles) {
      const image = within(profile).getByRole("img");
      expect(image).toHaveAttribute(
        "src",
        expect.stringMatching(/^\/images\/roles\/[a-z]+\.webp$/),
      );
      expect(image).toHaveAttribute("loading", "lazy");
      expect(within(profile).getByText(/^Capture d'un compte de démonstration, le /)).toBeVisible();
      const verbs = within(profile).getByRole("list", { name: /^Ce que fait le profil / });
      expect(within(verbs).getAllByRole("listitem")).toHaveLength(3);
    }
  });
});
