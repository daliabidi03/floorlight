import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { fakeInstrumentSentiment, fakeSentimentThemes } from "@/test/fake-ai";
import { marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const SYMBOL = "EURUSD";
const CARD = "Ce que disent les actualités";

function stub(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({ ...sessionHandlers(TRADER), ...marketHandlers(), ...handlers });
}

describe("sentiment des actualités (IA-SNT-01, IA-SNT-02)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("résume le ton des titres, en montre la courbe et cite les modèles", async () => {
    stub();
    await renderAppAt(`/markets/${SYMBOL}`);

    const card = await screen.findByRole("region", { name: CARD });
    expect(await within(card).findByText(/3 titres analysés/)).toBeInTheDocument();
    expect(card).toHaveTextContent("plutôt positifs");
    const list = within(card).getByRole("list", { name: "Derniers titres analysés" });
    expect(within(list).getByText("Positif")).toHaveClass("text-gain-text");
    expect(within(list).getByRole("link", { name: /Airbus raises/ })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
    expect(within(card).getByRole("group", { name: /jour par jour/ })).toBeInTheDocument();
    expect(card).toHaveTextContent("traduit de l'anglais vers le français");
    expect(card).toHaveTextContent("Simulation éducative");
  });

  it("ne dessine pas de courbe pour un seul jour", async () => {
    const [day] = fakeInstrumentSentiment().days;
    stub({
      [`GET /api/v1/ai/sentiment/instruments/${SYMBOL}`]: () =>
        jsonResponse(200, fakeInstrumentSentiment({ days: day === undefined ? [] : [day] })),
    });
    await renderAppAt(`/markets/${SYMBOL}`);

    const card = await screen.findByRole("region", { name: CARD });
    expect(await within(card).findByText(/sur 1 jour avec des actualités/)).toBeInTheDocument();
    expect(within(card).queryByRole("group", { name: /jour par jour/ })).not.toBeInTheDocument();
  });

  it("explique l'absence de titre", async () => {
    stub({
      [`GET /api/v1/ai/sentiment/instruments/${SYMBOL}`]: () =>
        jsonResponse(200, fakeInstrumentSentiment({ days: [], latest: [] })),
    });
    await renderAppAt(`/markets/${SYMBOL}`);

    const card = await screen.findByRole("region", { name: CARD });
    expect(
      await within(card).findByText("Pas de titre analysé pour cet instrument"),
    ).toBeInTheDocument();
  });

  it("montre l'erreur du service", async () => {
    stub({
      [`GET /api/v1/ai/sentiment/instruments/${SYMBOL}`]: () =>
        jsonResponse(503, { title: "Indisponible", status: 503, detail: "Sentiment absent." }),
    });
    await renderAppAt(`/markets/${SYMBOL}`);

    const card = await screen.findByRole("region", { name: CARD });
    expect(await within(card).findByText("Sentiment absent.")).toBeInTheDocument();
  });

  it("montre les thèmes en hausse dans l'onglet des actualités", async () => {
    stub();
    await renderAppAt("/markets#actualites");

    const card = await screen.findByRole("region", { name: "Thèmes en hausse" });
    expect(await within(card).findByText("inflation")).toBeInTheDocument();
    expect(card).toHaveTextContent("12 titres, ×6,2");
    expect(card).toHaveTextContent("usage non commercial");
  });

  it("dit quand aucun thème ne ressort", async () => {
    stub({
      "GET /api/v1/ai/sentiment/themes": () =>
        jsonResponse(200, fakeSentimentThemes({ themes: [] })),
    });
    await renderAppAt("/markets#actualites");

    const card = await screen.findByRole("region", { name: "Thèmes en hausse" });
    expect(await within(card).findByText("Aucun thème ne ressort")).toBeInTheDocument();
  });
});
