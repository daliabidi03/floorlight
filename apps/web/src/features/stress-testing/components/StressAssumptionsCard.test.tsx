import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { StressAssumptionsCard } from "./StressAssumptionsCard";

const ASSUMPTIONS = "GET /api/v1/risk-lab/stress-assumptions";

describe("hypothèses du stress test (EXT-17)", () => {
  it("montre chaque hypothèse avec sa valeur, sa source et la mention à valider", async () => {
    stubPlatform({
      [ASSUMPTIONS]: () =>
        jsonResponse(200, {
          mention: "Hypothèse à valider par l'encadrant",
          note: "Chaque valeur est choisie par l'équipe : la BCT n'en publie aucune.",
          assumptions: [
            {
              code: "SECURITIES_DURATION",
              label: "Duration modifiée des titres",
              value: 3,
              unit: "YEARS",
              source: "Valeur choisie par l'équipe.",
            },
            {
              code: "ALPHA",
              label: "Part du risque restée à la banque (alpha)",
              value: 0.35,
              unit: "SHARE",
              source: "IFSB GN-4, détermination d'alpha (2011).",
            },
            {
              code: "DEPOSIT_OUTFLOW",
              label: "Retraits par point de croissance perdu",
              value: 0.005,
              unit: "SHARE_PER_POINT",
              source: "IFSB-12.",
            },
          ],
        }),
    });

    renderWithQueryClient(<StressAssumptionsCard />);

    const table = await screen.findByRole("table", { name: /Hypothèses du stress test/ });
    expect(within(table).getByRole("row", { name: /Duration/ })).toHaveTextContent("3,0 ans");
    expect(within(table).getByRole("row", { name: /alpha/ })).toHaveTextContent(/35\s%.*IFSB GN-4/);
    expect(within(table).getByRole("row", { name: /Retraits/ })).toHaveTextContent(
      /0,5\s% par point/,
    );
    expect(screen.getByText("Hypothèse à valider par l'encadrant")).toBeVisible();
    expect(screen.getByText(/la BCT n'en publie aucune/)).toBeVisible();
  });

  it("dit quand le service ne répond pas", async () => {
    stubPlatform({
      [ASSUMPTIONS]: () =>
        jsonResponse(503, { detail: "Risk Lab momentanément indisponible", status: 503 }),
    });

    renderWithQueryClient(<StressAssumptionsCard />);

    expect(await screen.findByText(/momentanément indisponible/)).toBeVisible();
  });
});
