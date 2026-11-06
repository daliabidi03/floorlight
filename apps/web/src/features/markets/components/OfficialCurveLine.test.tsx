import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FAKE_US_BOND_FUNDAMENTALS } from "@/test/fake-market";

import { OfficialCurveLine } from "./OfficialCurveLine";

const TREASURY_CURVE = FAKE_US_BOND_FUNDAMENTALS.officialCurve;
if (TREASURY_CURVE === null) {
  throw new Error("le faux Trésor US a une courbe officielle");
}
const normalized = (text: string | null) => text?.replace(/[\u202f\u00a0]/g, " ") ?? "";

describe("courbe officielle d'une obligation (étape 3)", () => {
  it("dit que le prix est calculé sur la courbe, avec sa source, sa journée et son relevé", () => {
    render(
      <OfficialCurveLine
        curve={TREASURY_CURVE}
        priceSource="COMPUTED_FROM_CURVE"
        timezone="Africa/Tunis"
      />,
    );

    const line = screen.getByText(/^Prix calculé sur/);
    expect(normalized(line.textContent)).toContain("du 26/10/2026, relevée le 27/10/2026 02:02");
    expect(
      screen.getByRole("link", { name: /Daily Treasury Par Yield Curve Rates/ }),
    ).toHaveAttribute(
      "href",
      "https://home.treasury.gov/resource-center/data-chart-center/interest-rates",
    );
    expect(line.textContent).toContain("Méthode : taux au pair du Trésor");
    expect(line.textContent).toContain("Domaine public");
    expect(line.textContent).not.toContain("écart de crédit");
  });

  it("ne dit pas « calculé » quand le prix affiché est simulé", () => {
    render(<OfficialCurveLine curve={TREASURY_CURVE} priceSource="SIMULATED" timezone="UTC" />);

    expect(screen.getByText(/^En mode Réel différé, prix calculé sur/)).toBeInTheDocument();
  });

  it("dit l'écart de crédit d'un émetteur sans courbe propre, avec sa source officielle", () => {
    render(
      <OfficialCurveLine
        curve={{
          ...TREASURY_CURVE,
          creditSpreadBps: 97,
          creditSpreadSource: "taux à 10 ans de 4,44 % moins celui de l'Allemagne, 3,473 %, BCE",
        }}
        priceSource="COMPUTED_FROM_CURVE"
        timezone="UTC"
      />,
    );

    expect(screen.getByText(/^Prix calculé sur/).textContent).toContain(
      "plus un écart de crédit de 97 points de base (taux à 10 ans de 4,44 % moins celui de l'Allemagne, 3,473 %, BCE)",
    );
  });
});
