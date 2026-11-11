import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { fakeAiGuide, fakeMarketSignals } from "@/test/fake-ai";
import { marketHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const SYMBOL = "EURUSD";
const ROUTE = `GET /api/v1/ai/market-signals/${SYMBOL}`;

function stubInstrument(handlers: Record<string, FakeHandler> = {}, account = TRADER) {
  return stubPlatform({ ...sessionHandlers(account), ...marketHandlers(), ...handlers });
}

async function signalsCard() {
  return screen.findByRole("region", { name: "Régime de marché et séances inhabituelles" });
}

describe("signaux de marché sur la fiche actif (IA-PRD-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit ce qui s'est passé autour d'une séance, sans en faire une cause (EXT-10)", async () => {
    const user = userEvent.setup();
    stubInstrument({
      [`GET /api/v1/market/instruments/${SYMBOL}/moves/2026-10-12/context`]: () =>
        jsonResponse(200, {
          symbol: SYMBOL,
          day: "2026-10-12",
          firstDay: "2026-10-11",
          lastDay: "2026-10-13",
          articles: [
            {
              title: "La BCE surprend les marchés",
              link: "https://www.ecb.europa.eu/press/1",
              publishedAt: "2026-10-12T12:30:00Z",
              publisher: "Banque centrale européenne",
              attribution: "Banque centrale européenne",
              dayDistance: 0,
            },
          ],
          events: [
            {
              title: "Décision de politique monétaire",
              source: "ECB",
              zone: "EA",
              day: "2026-10-11",
              startsAt: null,
              dayDistance: -1,
            },
          ],
          sentence: "Autour de cette séance : 1 actualité et 1 événement du calendrier.",
          warning:
            "Ces éléments sont proches dans le temps : cela ne prouve pas qu'ils ont fait bouger le prix.",
        }),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);

    const card = await signalsCard();
    await user.click(await within(card).findByRole("button", { name: /autour du 12\/10\/2026/ }));

    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText(/1 actualité et 1 événement/)).toBeVisible();
    expect(
      within(dialog).getByRole("link", { name: "La BCE surprend les marchés" }),
    ).toHaveAttribute("href", "https://www.ecb.europa.eu/press/1");
    expect(dialog).toHaveTextContent("le jour même");
    expect(dialog).toHaveTextContent("la veille");
    expect(within(dialog).getByRole("note")).toHaveTextContent("ne prouve pas");
  });

  it("dit quand rien n'explique une séance", async () => {
    const user = userEvent.setup();
    stubInstrument({
      [`GET /api/v1/market/instruments/${SYMBOL}/moves/2026-10-12/context`]: () =>
        jsonResponse(200, {
          symbol: SYMBOL,
          day: "2026-10-12",
          firstDay: "2026-10-11",
          lastDay: "2026-10-13",
          articles: [],
          events: [],
          sentence:
            "Aucune explication trouvée dans les actualités et le calendrier de cette fenêtre.",
          warning: "Cela ne prouve rien.",
        }),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);

    const card = await signalsCard();
    await user.click(await within(card).findByRole("button", { name: /autour du 12\/10\/2026/ }));

    expect(await screen.findByText(/Aucune explication trouvée/)).toBeVisible();
    expect(screen.queryByRole("region", { name: "Actualités" })).not.toBeInTheDocument();
  });

  it("dit le régime, compare les deux détecteurs et explique la dernière anomalie", async () => {
    stubInstrument();
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);

    const card = await signalsCard();
    expect(await within(card).findByText("Baisse agitée")).toBeInTheDocument();
    expect(card).toHaveTextContent("depuis le 01/10/2026, 18 séances");
    expect(card).toHaveTextContent(
      "sur 440 séances jugées, le z-score en signale 2, l'Isolation Forest 1, dont 1 en commun.",
    );
    const table = within(card).getByRole("table", { name: "Séances inhabituelles" });
    expect(table).toHaveTextContent("12/10/2026");
    expect(table).toHaveTextContent("Z-score et Isolation Forest");
    expect(
      within(card).getByRole("heading", { name: "Pourquoi la séance du 12/10/2026 ?" }),
    ).toBeInTheDocument();
    expect(card).toHaveTextContent("Simulation éducative");
  });

  it("donne la méthode, les seuils et la norme de chaque signal, lus à l'ouverture (EXT-73)", async () => {
    const user = userEvent.setup();
    const guide = vi.fn(() => jsonResponse(200, fakeAiGuide()));
    stubInstrument({ "GET /api/v1/ai/guide": guide });
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);

    const card = await signalsCard();
    await within(card).findByText("Baisse agitée");
    expect(guide).not.toHaveBeenCalled();
    await user.click(within(card).getByText("Méthode, seuils et normes"));

    const z = await within(card).findByRole("region", { name: "Z-score" });
    expect(within(z).getByRole("list", { name: "Seuils : Z-score" })).toHaveTextContent(
      "Signalée au-delà de3 écarts types",
    );
    expect(z).toHaveTextContent("Règle des trois sigmas");
    expect(within(z).getByRole("button", { name: "C'est quoi : Z-score ?" })).toBeVisible();
    expect(guide).toHaveBeenCalledTimes(1);
  });

  it("le dit quand aucune séance ne sort de l'ordinaire", async () => {
    stubInstrument({
      [ROUTE]: () =>
        jsonResponse(
          200,
          fakeMarketSignals({
            anomalies: [],
            comparison: {
              testedSessions: 440,
              firstTestedDay: "2025-02-03",
              zscoreAnomalies: 0,
              forestAnomalies: 0,
              commonAnomalies: 0,
            },
          }),
        ),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);

    const card = await signalsCard();
    expect(await within(card).findByText(/Aucune séance inhabituelle/)).toBeInTheDocument();
    expect(within(card).queryByRole("table")).not.toBeInTheDocument();
  });

  it("explique un historique trop court au lieu d'inventer un régime", async () => {
    stubInstrument({
      [ROUTE]: () =>
        jsonResponse(
          200,
          fakeMarketSignals({
            regime: null,
            regimePeriods: [],
            anomalies: [],
            comparison: {
              testedSessions: 0,
              firstTestedDay: null,
              zscoreAnomalies: 0,
              forestAnomalies: 0,
              commonAnomalies: 0,
            },
          }),
        ),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);

    const card = await signalsCard();
    expect(await within(card).findByText(/Il faut 70 séances/)).toBeInTheDocument();
    expect(card).toHaveTextContent("un peu plus d'un an d'historique");
  });

  it("montre l'erreur du service et permet de réessayer", async () => {
    let isDown = true;
    stubInstrument({
      [ROUTE]: () =>
        isDown
          ? jsonResponse(503, { title: "Indisponible", status: 503, detail: "Historique absent." })
          : jsonResponse(200, fakeMarketSignals()),
    });
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);
    const user = userEvent.setup();

    const card = await signalsCard();
    expect(await within(card).findByText("Historique absent.")).toBeInTheDocument();
    isDown = false;
    await user.click(within(card).getByRole("button", { name: "Réessayer" }));

    expect(await within(card).findByText("Baisse agitée")).toBeInTheDocument();
  });

  it("reste invisible sans la permission d'utiliser l'IA", async () => {
    const reader = fakeAccount({ roles: ["TRADER"], permissions: ["market:read"] });
    const signals = vi.fn<FakeHandler>(() => jsonResponse(200, fakeMarketSignals()));
    stubInstrument({ [ROUTE]: signals }, reader);
    await renderAppAt(`/markets/${SYMBOL}?onglet=technique`);

    await screen.findByRole("region", { name: "Lecture des indicateurs" });
    expect(
      screen.queryByRole("region", { name: "Régime de marché et séances inhabituelles" }),
    ).not.toBeInTheDocument();
    expect(signals).not.toHaveBeenCalled();
  });
});
