import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { fakeInstrumentDetail } from "@/test/fake-market";
import { renderWithQueryClient } from "@/test/render";

import { OfficialLinksCard } from "./OfficialLinksCard";

describe("Liens officiels d'un instrument (étape 3e)", () => {
  it("donne chaque lien avec sa nature et le résultat de sa dernière vérification", () => {
    renderWithQueryClient(<OfficialLinksCard instrument={fakeInstrumentDetail()} />);

    const list = screen.getByRole("list", { name: "Liens officiels : Euro / Dollar américain" });
    const [ecb, fed] = within(list).getAllByRole("listitem");
    if (ecb === undefined || fed === undefined) {
      throw new Error("deux liens attendus");
    }
    expect(ecb).toHaveTextContent("Banque centrale");
    expect(ecb).toHaveTextContent("vérifié le 29/10/2026");
    expect(within(ecb).getByRole("link")).toHaveAttribute("href", "https://www.ecb.europa.eu/");
    expect(fed).toHaveTextContent(
      "le site refuse les robots : non vérifié automatiquement (essai du 29/10/2026)",
    );
  });

  it("n'affiche pas un lien mort, et dit pourquoi un instrument n'a aucun lien", () => {
    renderWithQueryClient(
      <OfficialLinksCard
        instrument={fakeInstrumentDetail({
          name: "BTA Tunisie 8,50 % 2033 (simulé)",
          officialLinks: [
            {
              kind: "ISSUER",
              label: "Ancienne page",
              url: "https://example.org/disparue",
              outcome: "DEAD",
              checkedAt: "2026-10-29T19:11:40Z",
            },
          ],
          noOfficialLinkReason:
            "Le site du ministère des Finances présente un certificat invalide.",
        })}
      />,
    );

    expect(screen.getByText("Aucun lien officiel vérifié")).toBeInTheDocument();
    expect(screen.getByText(/certificat invalide/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ancienne page/ })).not.toBeInTheDocument();
  });
});
