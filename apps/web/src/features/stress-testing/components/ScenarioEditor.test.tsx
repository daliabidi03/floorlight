import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  DeriveRequest,
  ShockBoundsResponse,
  VariableLinkResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { ScenarioEditor } from "./ScenarioEditor";
import { VariableLinksGraph } from "./VariableLinksGraph";

const YEARS = [2026, 2027, 2028];
const BOUNDS: ShockBoundsResponse[] = [
  { variable: "TOURISM", label: "Tourisme", minimum: -80, maximum: 50, unit: "%", years: YEARS },
  {
    variable: "GDP_GROWTH",
    label: "Croissance du PIB",
    minimum: -15,
    maximum: 5,
    unit: "points",
    years: YEARS,
  },
];

function link(isRetained: boolean, source: VariableLinkResponse["source"]): VariableLinkResponse {
  return {
    source,
    sourceLabel: source === "TOURISM" ? "Tourisme" : "Pétrole",
    target: "GDP_GROWTH",
    targetLabel: "Croissance du PIB",
    form: "CHANGE_TO_FLOW",
    lag: 0,
    coefficient: isRetained ? 0.116 : 0.035,
    tValue: isRetained ? 5.41 : 2.04,
    rSquared: 0.65,
    observations: 25,
    firstYear: 1996,
    lastYear: 2020,
    country: "Tunisie",
    dataSource: "Banque mondiale, World Development Indicators",
    isRetained,
    reading: isRetained
      ? "Des recettes du tourisme qui baissent font baisser la croissance de l'année."
      : "Relation de signe contraire à l'économie : non retenue.",
  };
}

const LINKS = [link(true, "TOURISM"), link(false, "OIL_PRICE")];

function sentJson(init: RequestInit | undefined): DeriveRequest {
  return JSON.parse(init?.body as string) as DeriveRequest;
}

describe("les variables liées dans l'éditeur (EXT-166 à EXT-168)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("déduit la croissance des chocs du tourisme, puis la garde quand l'auteur la verrouille", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubPlatform({
      "GET /api/v1/risk-lab/scenarios/bounds": () => jsonResponse(200, BOUNDS),
      "GET /api/v1/risk-lab/scenarios/links": () => jsonResponse(200, LINKS),
      "POST /api/v1/risk-lab/scenarios/derive": () =>
        jsonResponse(200, {
          shocks: [
            { variable: "TOURISM", label: "Tourisme", values: [-20, 0, 0] },
            { variable: "GDP_GROWTH", label: "Croissance du PIB", values: [-2.3, 2.3, 0] },
          ],
          derivedVariables: ["GDP_GROWTH"],
        }),
    });
    renderWithQueryClient(<ScenarioEditor scenarios={[]} />);

    const tourism = await screen.findByRole("group", { name: "Tourisme" });
    const growth = screen.getByRole("group", { name: /Croissance du PIB/ });
    const deduced = await within(growth).findByRole("button", { name: "Déduite" });
    expect(deduced).toHaveAttribute("aria-pressed", "true");
    // Aucune requête tant que l'auteur n'a rien fixé
    const derives = () => fetchSpy.mock.calls.filter(([url]) => url.endsWith("/scenarios/derive"));
    expect(derives()).toHaveLength(0);

    fireEvent.change(within(tourism).getByRole("slider", { name: "2026" }), {
      target: { value: "-20" },
    });

    expect(await within(growth).findByText(/Suit vos chocs/)).toBeVisible();
    expect(within(growth).getByRole("slider", { name: "2026" })).toHaveValue("-2.3");
    expect(sentJson(derives()[0]?.[1])).toEqual({
      horizon: 3,
      shocks: [{ variable: "TOURISM", values: [-20, 0, 0] }],
      locked: [],
    });

    await user.click(deduced);

    expect(deduced).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => {
      expect(sentJson(derives().at(-1)?.[1]).locked).toEqual(["GDP_GROWTH"]);
    });
    expect(within(growth).getByRole("slider", { name: "2026" })).toHaveValue("-2.3");
  });

  it("montre chaque relation, retenue ou non, avec sa qualité et sa source", async () => {
    stubPlatform({
      "GET /api/v1/risk-lab/scenarios/links": () => jsonResponse(200, LINKS),
    });
    renderWithQueryClient(<VariableLinksGraph />);

    const list = await screen.findByRole("list", { name: "Les relations estimées" });
    const statuses = within(list)
      .getAllByRole("listitem")
      .map((item) => within(item).getByText(/^(Non retenue|Retenue)$/).textContent);
    expect(statuses).toEqual(["Retenue", "Non retenue"]);
    expect(within(list).getByText(/t = 5,41 · R² = 0,65 · 25 ans \(1996 à 2020\)/)).toBeVisible();
    expect(screen.getByRole("img", { name: /1 relation retenue sur 2/ })).toBeInTheDocument();
  });

  it("dit quand les liens ne répondent pas", async () => {
    stubPlatform({
      "GET /api/v1/risk-lab/scenarios/links": () =>
        jsonResponse(503, { status: 503, detail: "Le Risk Lab ne répond pas." }),
    });
    renderWithQueryClient(<VariableLinksGraph />);

    expect(await screen.findByText("Le Risk Lab ne répond pas.")).toBeVisible();
  });
});
