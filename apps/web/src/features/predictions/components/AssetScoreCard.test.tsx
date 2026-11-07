import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useToastStore } from "@/shared/ui/toast-store";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { fakeAssetScore, fakeAssetScoreModel } from "@/test/fake-ai";
import { marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const SYMBOL = "EURUSD";
const ROUTE = `GET /api/v1/ai/asset-scores/${SYMBOL}`;
const CARD = "Risque et performance attendue";

function stubInstrument(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...handlers });
}

function scored(overrides: Parameters<typeof fakeAssetScore>[0] = {}): FakeHandler {
  return () =>
    jsonResponse(200, { symbol: SYMBOL, score: fakeAssetScore({ symbol: SYMBOL, ...overrides }) });
}

describe("score de l'actif sur sa fiche (IA-PRD-04)", () => {
  afterEach(() => {
    useToastStore.setState({ toasts: [] });
    vi.unstubAllGlobals();
  });

  it("donne les deux notes, l'incertitude, la référence et l'explication", async () => {
    stubInstrument({ [ROUTE]: scored() });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await screen.findByRole("region", { name: CARD });
    expect(await within(card).findByText("72")).toBeInTheDocument();
    expect(card).toHaveTextContent("sur 100, plutôt haut");
    expect(within(card).getByText("41")).toBeInTheDocument();
    expect(card).toHaveTextContent("sur 100, dans la moyenne");
    expect(card).toHaveTextContent("80 % des fois");
    expect(within(card).getByText("À lire avec prudence")).toBeInTheDocument();
    expect(card).toHaveTextContent("celui du rendement n'est pas meilleur que sa référence");
    expect(card).toHaveTextContent("tire la prévision vers le haut");
    expect(card).toHaveTextContent("Simulation éducative");
  });

  it("explique aussi la note de performance", async () => {
    stubInstrument({ [ROUTE]: scored() });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: CARD });
    await user.click(await within(card).findByRole("radio", { name: "La performance" }));

    expect(card).toHaveTextContent("tire la prévision vers le bas");
  });

  it("dit quand l'instrument n'a pas servi à l'apprentissage", async () => {
    stubInstrument({ [ROUTE]: scored({ isInBasket: false }) });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await screen.findByRole("region", { name: CARD });
    expect(await within(card).findByText("Instrument hors du panier appris")).toBeInTheDocument();
  });

  it("n'invente aucune note sans modèle", async () => {
    stubInstrument();
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);

    const card = await screen.findByRole("region", { name: CARD });
    expect(await within(card).findByText("Pas encore de note pour cet instrument")).toBeVisible();
    expect(within(card).queryByRole("button", { name: /Garder/ })).not.toBeInTheDocument();
  });

  it("montre l'erreur du service et permet de réessayer", async () => {
    let isDown = true;
    stubInstrument({
      [ROUTE]: (init, url) =>
        isDown
          ? jsonResponse(503, { title: "Indisponible", status: 503, detail: "Modèle injoignable." })
          : scored()(init, url),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: CARD });
    expect(await within(card).findByText("Modèle injoignable.")).toBeInTheDocument();
    isDown = false;
    await user.click(within(card).getByRole("button", { name: "Réessayer" }));

    expect(await within(card).findByText("72")).toBeInTheDocument();
  });

  it("garde la note affichée dans Mes analyses", async () => {
    const keep = vi.fn<FakeHandler>(() =>
      jsonResponse(201, {
        id: "k1",
        symbol: SYMBOL,
        kind: "ASSET_SCORE",
        createdAt: "2026-10-27T09:00:00Z",
        marketSignals: null,
        assetScore: fakeAssetScore({ model: fakeAssetScoreModel() }),
      }),
    );
    stubInstrument({
      [ROUTE]: scored(),
      "POST /api/v1/ai/asset-analyses": keep,
      "GET /api/v1/ai/asset-analyses": () => jsonResponse(200, []),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=prediction`);
    const user = userEvent.setup();

    const card = await screen.findByRole("region", { name: CARD });
    await user.click(await within(card).findByRole("button", { name: "Garder dans Mes analyses" }));

    await waitFor(() => {
      expect(keep).toHaveBeenCalledOnce();
    });
    expect(sentJson(keep.mock.calls[0]?.[0])).toEqual({ symbol: SYMBOL, kind: "ASSET_SCORE" });
    expect(useToastStore.getState().toasts.at(-1)?.title).toBe("Note gardée");
  });
});
