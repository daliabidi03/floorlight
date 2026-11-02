import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { OptionStrategyRequest } from "@/shared/lib/api/generated/market-engine";
import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { catalogueHandlers } from "@/test/fake-market";
import { optionLabHandlers } from "@/test/fake-option-lab";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

/** Espaces insécables de fr-FR remplacées, pour chercher un montant écrit. */
function plain(text: string | null): string {
  return (text ?? "").replace(/\u202f|\u00a0/g, " ");
}

function openLab(
  handlers: Record<string, FakeHandler> = {},
  requests: OptionStrategyRequest[] = [],
) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...catalogueHandlers(),
    ...optionLabHandlers(requests),
    ...handlers,
  });
  return renderAppAt("/academy/advanced-strategies");
}

describe("Stratégies avancées : laboratoire des options (FOR-04)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre un call couvert sur Coca-Cola au prix de Black-Scholes, ses extrêmes et ses sources", async () => {
    const requests: OptionStrategyRequest[] = [];
    await openLab({}, requests);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Stratégies avancées" }),
    ).toBeVisible();
    expect(screen.getByText(/pas un conseil en investissement/)).toBeVisible();
    const legs = await screen.findByRole("table", {
      name: "Prime et sensibilités de chaque jambe, puis de la position",
    });
    expect(plain(legs.textContent)).toContain("Call vendu, prix d'exercice 100,64 USD");
    expect(plain(legs.textContent)).toContain("Action achetée");
    expect(plain(screen.getByText(/^Vous payez/).textContent)).toBe("Vous payez 9 375,51 USD");
    expect(
      plain(screen.getByText(/elle gagne si le cours finit au-dessus de/).textContent),
    ).toContain("Call couvert : à l'échéance, elle gagne si le cours finit au-dessus de 93,76 USD");
    expect(screen.getByText(/Pour un delta nul, vendez 64 actions\./)).toBeVisible();
    expect(screen.getByRole("link", { name: /Federal Reserve Bank of New York/ })).toBeVisible();
    expect(
      screen.getByRole("group", {
        name: "Graphique : gain ou perte de la position selon le cours de l'action",
      }),
    ).toBeVisible();
    expect(requests[0]).toEqual({
      symbol: "KO",
      strategy: "COVERED_CALL",
      moneyness: [1.05],
      days: 91,
      quantity: 100,
      volatility: null,
      annualRate: null,
    });
  });

  it("changer de stratégie relance le calcul avec ses prix d'exercice par défaut", async () => {
    const user = userEvent.setup();
    const requests: OptionStrategyRequest[] = [];
    await openLab({}, requests);
    await screen.findByText(/^Vous payez/);

    await user.selectOptions(screen.getByRole("combobox", { name: /Stratégie/ }), "STRADDLE");

    const takeaway = await screen.findByText(/Straddle : à l'échéance/);
    expect(plain(takeaway.textContent)).toContain(
      "elle gagne si le cours finit au-dessous de 88,59 USD ou au-dessus de 103,11 USD",
    );
    expect(requests.at(-1)).toMatchObject({ strategy: "STRADDLE", moneyness: [1] });
  });

  it("choisir sa volatilité et son échéance les envoie au calcul", async () => {
    const user = userEvent.setup();
    const requests: OptionStrategyRequest[] = [];
    await openLab({}, requests);
    await screen.findByText(/^Vous payez/);

    await user.click(screen.getByRole("checkbox", { name: "Choisir ma volatilité" }));
    await user.click(screen.getByRole("radio", { name: "1 an" }));

    expect(screen.getByRole("slider", { name: "Volatilité annuelle" })).toHaveValue("0.19");
    await waitFor(() => {
      expect(requests.at(-1)).toMatchObject({ volatility: 0.19, days: 365 });
    });
  });

  it("un nombre d'actions impossible est expliqué et n'est pas envoyé", async () => {
    const user = userEvent.setup();
    const requests: OptionStrategyRequest[] = [];
    await openLab({}, requests);
    await screen.findByText(/^Vous payez/);

    const quantity = screen.getByRole("spinbutton", { name: "Nombre d'actions" });
    await user.clear(quantity);
    await user.type(quantity, "0");

    expect(screen.getByText("Un nombre entier d'actions, de 1 à 100 000.")).toBeVisible();
    expect(requests.every((request) => request.quantity === 100)).toBe(true);
  });

  it("un calcul refusé par le moteur est expliqué", async () => {
    await openLab({
      "POST /api/v1/market/option-strategies/evaluate": () =>
        jsonResponse(422, {
          status: 422,
          code: "NO_VOLATILITY",
          detail: "Moins de trois mois d'historique pour estimer la volatilité : saisissez-en une.",
        }),
    });

    const notice = await screen.findByText("Calcul impossible avec ces réglages");
    expect(
      within(notice.closest("div") ?? document.body).getByText(/saisissez-en une/),
    ).toBeVisible();
  });

  it("sans la liste des stratégies, l'écran le dit et propose de réessayer", async () => {
    await openLab({
      "GET /api/v1/market/option-strategies": () => jsonResponse(503, { status: 503 }),
    });

    expect(
      await screen.findByText(
        "Les stratégies d'options sont indisponibles pour le moment.",
        undefined,
        {
          timeout: 5000,
        },
      ),
    ).toBeVisible();
  });
});
