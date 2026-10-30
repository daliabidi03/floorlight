import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { marketHandlers } from "@/test/fake-market";
import { fakePortfolio, fakeRiskLimits } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const PORTFOLIO = fakePortfolio();
const ROUTE = `/api/v1/portfolios/${PORTFOLIO.id}`;

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

async function showLimits(handlers: Record<string, FakeHandler>) {
  stubPlatform({
    ...sessionHandlers(TRADER),
    ...marketHandlers(),
    [`GET ${ROUTE}`]: () => jsonResponse(200, PORTFOLIO),
    [`GET ${ROUTE}/transactions`]: () => jsonResponse(200, []),
    [`GET ${ROUTE}/positions`]: () => jsonResponse(200, []),
    "GET /api/v1/protections": () => jsonResponse(200, []),
    ...handlers,
  });
  await renderAppAt(`/portfolios/${PORTFOLIO.id}`);
}

describe("Limites de risque du portefeuille (RSK-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les limites de la plateforme tant que le client n'a pas réglé les siennes", async () => {
    await showLimits({ [`GET ${ROUTE}/risk-limits`]: () => jsonResponse(200, fakeRiskLimits()) });

    const table = await screen.findByRole("table", { name: "Limites de risque du portefeuille" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(5);
    // Une ligne par limite : la concentration a ses deux seuils, avertissement et blocage
    expect(normalizeSpaces(rows[1]?.textContent ?? null)).toBe(
      "Part d'un instrumentChaque instrument40 %60 %Plateforme",
    );
    expect(normalizeSpaces(rows[4]?.textContent ?? null)).toBe(
      "VaR 95 % à 1 jourTout le portefeuille3 %—aucunPlateforme",
    );
  });

  it("enregistre une règle générale et une exception pour un instrument", async () => {
    const replace = vi.fn<FakeHandler>(() => jsonResponse(200, fakeRiskLimits()));
    await showLimits({
      [`GET ${ROUTE}/risk-limits`]: () => jsonResponse(200, fakeRiskLimits()),
      [`PUT ${ROUTE}/risk-limits`]: replace,
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Modifier les limites" }));
    const dialog = await screen.findByRole("dialog", { name: "Limites de risque" });
    const warning = within(dialog).getByLabelText("Avertissement en % : Part d'un instrument");
    await user.clear(warning);
    await user.type(warning, "25");
    await user.click(within(dialog).getByRole("button", { name: "Ajouter une exception" }));
    await user.type(within(dialog).getByLabelText("Exception 1 : symbole (KO…)"), "ko");
    const exceptionBlocking = within(dialog).getByLabelText("Exception 1 : blocage en %");
    await user.clear(exceptionBlocking);
    await user.type(exceptionBlocking, "70");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(replace).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(replace.mock.calls[0]?.[0])).toEqual({
      rules: [
        { kind: "MAX_POSITION_WEIGHT", target: null, threshold: "0.25", severity: "WARN" },
        { kind: "MAX_POSITION_WEIGHT", target: null, threshold: "0.6", severity: "BLOCK" },
        { kind: "MAX_ASSET_CLASS_WEIGHT", target: null, threshold: "0.8", severity: "WARN" },
        { kind: "MAX_CURRENCY_WEIGHT", target: null, threshold: "0.6", severity: "WARN" },
        { kind: "MAX_DAILY_VAR", target: null, threshold: "0.03", severity: "WARN" },
        { kind: "MAX_POSITION_WEIGHT", target: "KO", threshold: "0.7", severity: "BLOCK" },
      ],
    });
  });

  it("refuse un avertissement au-dessus du blocage", async () => {
    await showLimits({ [`GET ${ROUTE}/risk-limits`]: () => jsonResponse(200, fakeRiskLimits()) });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Modifier les limites" }));
    const dialog = await screen.findByRole("dialog", { name: "Limites de risque" });
    const warning = within(dialog).getByLabelText("Avertissement en % : Part d'un instrument");
    await user.clear(warning);
    await user.type(warning, "70");

    expect(
      within(dialog).getByText("Le blocage doit être plus haut que l'avertissement."),
    ).toBeInTheDocument();
  });

  it("explique un refus du serveur et une part hors limites", async () => {
    await showLimits({
      [`GET ${ROUTE}/risk-limits`]: () => jsonResponse(200, fakeRiskLimits()),
      [`PUT ${ROUTE}/risk-limits`]: () =>
        jsonResponse(422, {
          status: 422,
          code: "LIMIT_TARGET_INVALID",
          detail: "Aucun instrument négociable ne porte le symbole NOPE.",
        }),
    });
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Modifier les limites" }));
    const dialog = await screen.findByRole("dialog", { name: "Limites de risque" });
    const var95 = within(dialog).getByLabelText("Avertissement en % : VaR 95 % à 1 jour");
    await user.clear(var95);
    await user.type(var95, "150");
    expect(within(dialog).getByText("Une part de 0,01 à 100 %.")).toBeInTheDocument();
    await user.clear(var95);
    await user.type(var95, "3");
    await user.click(within(dialog).getByRole("button", { name: "Ajouter une exception" }));
    await user.type(within(dialog).getByLabelText("Exception 1 : symbole (KO…)"), "NOPE");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));

    expect(
      await within(dialog).findByText("Aucun instrument négociable ne porte le symbole NOPE."),
    ).toBeInTheDocument();
  });
});
