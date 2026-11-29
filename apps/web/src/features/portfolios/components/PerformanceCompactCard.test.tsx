import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform, TRADER_PERMISSIONS } from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { fakePerformance, fakePortfolio } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;

function plain(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");
}

async function showPortfolios() {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    "GET /api/v1/portfolios": () => jsonResponse(200, [PORTFOLIO]),
    [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
    [`GET ${ROUTE}/positions`]: () => jsonResponse(200, []),
    "GET /api/v1/protections": () => jsonResponse(200, []),
    [`GET ${ROUTE}/performance`]: () => jsonResponse(200, fakePerformance()),
  });
  await renderAppAt("/portfolios");
  const heading = await screen.findByRole("heading", { name: "Performance" });
  const card = heading.closest("section");
  if (card === null) {
    throw new Error("carte « Performance » introuvable");
  }
  return card;
}

describe("Performance compacte des portefeuilles (EXT-243, A.2 n° 2)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre le rendement depuis l'ouverture face à l'indice, puis celui de la période choisie", async () => {
    const card = await showPortfolios();
    const user = userEvent.setup();

    const periods = await within(card).findByRole("radiogroup", { name: "Période du rendement" });
    // Le mois, plus long que le portefeuille, n'est pas répété (EXT-242)
    expect(
      within(periods)
        .getAllByRole("radio")
        .map((option) => option.getAttribute("aria-label")),
    ).toEqual(["1 jour", "Depuis l'ouverture"]);
    // Signe, flèche et couleur du composant commun ; le lecteur d'écran entend « en hausse de »
    expect(plain(card.textContent)).toContain(
      "Portefeuille, depuis l'ouvertureen hausse de +2,9 %",
    );
    expect(plain(card.textContent)).toContain("S&P 500en hausse de +2,0 %");
    expect(plain(card.textContent)).toContain("P&L réalisé+39,10 USD");
    expect(plain(card.textContent)).toContain("P&L latent-12,40 USD");
    // Le tableau complet n'est pas dans la page : il s'ouvre dans le volet
    expect(
      screen.queryByRole("table", { name: "Rendement du portefeuille et de l'indice par période" }),
    ).toBeNull();

    await user.click(within(periods).getByRole("radio", { name: "1 jour" }));
    expect(plain(card.textContent)).toContain("Portefeuille, 1 jouren hausse de +2,9 %");
  });

  it("ouvre le tableau complet des rendements, la méthode et les sources dans un volet", async () => {
    const card = await showPortfolios();
    const user = userEvent.setup();

    await user.click(await within(card).findByRole("button", { name: "Tous les rendements" }));

    const panel = await screen.findByRole("dialog", { name: "Rendements par période" });
    const table = within(panel).getByRole("table", {
      name: "Rendement du portefeuille et de l'indice par période",
    });
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => plain(row.textContent)),
    ).toEqual([
      expect.stringContaining("Portefeuille"),
      "1 jour+2,9 %+2,0 %",
      "Depuis l'ouverture+2,9 %+2,0 %",
    ]);
    expect(within(panel).getByText("Synthétique")).toBeInTheDocument();
  });

  it("met les positions juste sous les chiffres clés, à côté de la performance", async () => {
    await showPortfolios();

    const primary = document.querySelector("[data-primary]");
    expect(primary).not.toBeNull();
    expect(
      within(primary as HTMLElement).getByRole("heading", { name: /Positions/ }),
    ).toBeInTheDocument();
  });
});
