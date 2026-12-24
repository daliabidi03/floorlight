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
import { FAKE_INSTRUMENTS } from "@/test/fake-market";
import { fakeJournalLine, fakePortfolio, fakePosition } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const ANALYST = fakeAccount({ roles: ["ANALYST"], permissions: ["market:read"] });
const LIST_ROUTE = "GET /api/v1/portfolios";

function normalizeSpaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-");
}

describe("Mes portefeuilles (TRD-04, UI-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("garde les onglets de détail accessibles sous la vue du portefeuille", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () => jsonResponse(200, [fakePortfolio()]),
    });
    await renderAppAt("/portfolios");

    const disclosure = await screen.findByText("Analyse détaillée");
    // La répartition est visible sous les positions, pas dans un onglet (ADR-115)
    expect(screen.getByRole("region", { name: "Répartition" })).toBeVisible();
    expect(screen.queryByRole("tab", { name: "Risque" })).toBeNull();
    await userEvent.click(disclosure);
    for (const name of ["Risque", "Transactions récentes"]) {
      expect(await screen.findByRole("tab", { name })).toBeVisible();
    }
  });

  it.each([true, false])(
    "lit le catalogue complet uniquement pour une position absente du bandeau (présente : %s)",
    async (isFeatured) => {
      const portfolio = fakePortfolio();
      const catalogue = FAKE_INSTRUMENTS.map((instrument) =>
        instrument.symbol === "KO" ? { ...instrument, isFeatured, tickSize: "0.01" } : instrument,
      );
      const readFull = vi.fn(() => jsonResponse(200, catalogue));
      stubPlatform({
        ...sessionHandlers(TRADER),
        [LIST_ROUTE]: () => jsonResponse(200, [portfolio]),
        [`GET /api/v1/portfolios/${portfolio.id}/positions`]: (_init, url) =>
          jsonResponse(200, url.searchParams.get("status") === "OPEN" ? [fakePosition()] : []),
        "GET /api/v1/market/instruments": (_init, url) =>
          url.searchParams.get("featuredOnly") === "true"
            ? jsonResponse(
                200,
                catalogue.filter((instrument) => instrument.isFeatured),
              )
            : readFull(),
      });
      await renderAppAt("/portfolios");

      const table = await screen.findByRole("table", { name: "Positions ouvertes" });
      expect(await within(table).findByText("112,00 USD")).toBeVisible();
      expect(readFull).toHaveBeenCalledTimes(isFeatured ? 0 : 1);
    },
  );

  it("explique la liste vide et ouvre un premier portefeuille en dinars, puis affiche sa page", async () => {
    const opened = fakePortfolio({
      id: "aaaaaaaa-0000-0000-0000-000000000002",
      name: "Bourse de Tunis",
      referenceCurrency: "TND",
      initialCapital: "50000.500",
      cash: "50000.500",
      investedValue: "0.000",
      totalValue: "50000.500",
      profitSinceStart: "0.000",
    });
    const open = vi.fn<FakeHandler>(() => jsonResponse(201, opened));
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () => jsonResponse(200, []),
      "POST /api/v1/portfolios": open,
      [`GET /api/v1/portfolios/${opened.id}`]: () => jsonResponse(200, opened),
      [`GET /api/v1/portfolios/${opened.id}/transactions`]: () =>
        jsonResponse(200, [
          fakeJournalLine({ currency: "TND", amount: "50000.500", cashAfter: "50000.500" }),
        ]),
    });
    await renderAppAt("/portfolios");
    const user = userEvent.setup();

    expect(await screen.findByText("Aucun portefeuille pour l'instant")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ouvrir mon premier portefeuille" }));
    const dialog = await screen.findByRole("dialog", { name: "Ouvrir un portefeuille" });
    await user.type(within(dialog).getByLabelText("Nom"), "Bourse de Tunis");
    await user.selectOptions(within(dialog).getByLabelText("Devise de référence"), "TND");
    const capital = within(dialog).getByLabelText("Capital initial (TND)");
    await user.clear(capital);
    await user.type(capital, "50 000,500");
    await user.click(within(dialog).getByRole("button", { name: "Ouvrir" }));

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
    expect(sentJson(open.mock.calls[0]?.[0])).toEqual({
      name: "Bourse de Tunis",
      referenceCurrency: "TND",
      initialCapital: "50000.500",
    });
    expect(await screen.findByRole("heading", { name: "Bourse de Tunis" })).toBeInTheDocument();
    const indicators = screen.getByRole("region", { name: "Indicateurs du portefeuille" });
    expect(normalizeSpaces(indicators.textContent)).toContain("50 000,500 TND");
    expect(normalizeSpaces(indicators.textContent)).toContain(
      "tout le portefeuille est en liquidités",
    );
    const journal = await screen.findByRole("table", {
      name: "Journal des mouvements de liquidités",
    });
    expect(normalizeSpaces(journal.textContent)).toContain("+50 000,500 TND");
  });

  it("refuse un capital hors bornes ou avec des décimales que la devise n'a pas", async () => {
    const open = vi.fn<FakeHandler>(() => jsonResponse(201, fakePortfolio()));
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () => jsonResponse(200, []),
      "POST /api/v1/portfolios": open,
    });
    await renderAppAt("/portfolios");
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Ouvrir mon premier portefeuille" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Ouvrir un portefeuille" });
    await user.type(within(dialog).getByLabelText("Nom"), "Yens");
    await user.selectOptions(within(dialog).getByLabelText("Devise de référence"), "JPY");
    const capital = within(dialog).getByLabelText("Capital initial (JPY)");
    await user.clear(capital);
    await user.type(capital, "1000000,5");
    await user.click(within(dialog).getByRole("button", { name: "Ouvrir" }));
    expect(
      await within(dialog).findByText(/sans décimale/, { selector: "[id$='-erreur']" }),
    ).toBeInTheDocument();

    await user.clear(capital);
    await user.type(capital, "50");
    await user.click(within(dialog).getByRole("button", { name: "Ouvrir" }));
    expect(
      normalizeSpaces(
        (await within(dialog).findByText(/^De 100/, { selector: "[id$='-erreur']" })).textContent,
      ),
    ).toBe("De 100 JPY à 1 000 000 000 JPY.");
    expect(open).not.toHaveBeenCalled();
  });

  it("affiche le refus du serveur : un nom déjà pris", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () => jsonResponse(200, [fakePortfolio()]),
      "POST /api/v1/portfolios": () =>
        jsonResponse(422, {
          status: 422,
          code: "PORTFOLIO_NAME_TAKEN",
          detail: "Vous avez déjà un portefeuille de ce nom.",
        }),
    });
    await renderAppAt("/portfolios");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Ouvrir un portefeuille" }));
    const dialog = await screen.findByRole("dialog", { name: "Ouvrir un portefeuille" });
    await user.type(within(dialog).getByLabelText("Nom"), "croissance");
    await user.click(within(dialog).getByRole("button", { name: "Ouvrir" }));

    expect(
      await within(dialog).findByText("Vous avez déjà un portefeuille de ce nom."),
    ).toBeInTheDocument();
  });

  it("liste chaque portefeuille dans sa devise, avec son gain signé et la phrase « À retenir »", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () =>
        jsonResponse(200, [
          fakePortfolio({
            cash: "40000.00",
            investedValue: "61500.00",
            totalValue: "101500.00",
            profitSinceStart: "1500.00",
          }),
          fakePortfolio({
            id: "aaaaaaaa-0000-0000-0000-000000000003",
            name: "Yens",
            referenceCurrency: "JPY",
            initialCapital: "10000000",
            cash: "10000000",
            investedValue: "0",
            totalValue: "10000000",
            profitSinceStart: "0",
          }),
        ]),
    });
    await renderAppAt("/portfolios");

    await userEvent.setup().click(await screen.findByText("Comparer les portefeuilles"));
    const growth = await screen.findByRole("link", { name: "Croissance" });
    const growthCard = normalizeSpaces(growth.closest("article")?.textContent ?? null);
    expect(growthCard).toContain("101 500,00 USD");
    expect(growthCard).toContain("+1 500,00 USD (+1,50 %)");
    const yen = normalizeSpaces(
      screen.getByRole("link", { name: "Yens" }).closest("article")?.textContent ?? null,
    );
    expect(yen).toContain("10 000 000 JPY");
    expect(yen).not.toContain("10 000 000,00");
    // La phrase « À retenir » s'ouvre derrière ⓘ (EXT-231)
    const synthesis = screen.getByRole("region", { name: "Synthèse" });
    await userEvent
      .setup()
      .click(within(synthesis).getByRole("button", { name: "C'est quoi : À retenir" }));
    expect(await screen.findByText(/« Croissance » fait le meilleur parcours/)).toBeInTheDocument();
  });

  it("dit que l'exécution est simulée, jamais que les prix le sont (EXT-241, V-12)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () => jsonResponse(200, [fakePortfolio()]),
    });
    await renderAppAt("/portfolios");

    const heading = await screen.findByRole("heading", { level: 1, name: /Mes portefeuilles/ });
    const header = heading.closest("header");
    if (header === null) throw new Error("en-tête de la page absent");
    // Les valeurs viennent des cours du moment, réels ou simulés selon l'instrument : seul l'argent
    // et l'exécution sont toujours simulés (ADR-034)
    expect(within(header).getByText("Exécution simulée")).toBeInTheDocument();
    expect(within(header).queryByText("Simulé")).not.toBeInTheDocument();
  });

  it("nomme le bouton d'un portefeuille par son texte visible, puis son nom (AUD-38)", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () =>
        jsonResponse(200, [
          fakePortfolio(),
          fakePortfolio({ id: "aaaaaaaa-0000-0000-0000-000000000003", name: "Yens" }),
        ]),
    });
    await renderAppAt("/portfolios");

    await userEvent.setup().click(await screen.findByText("Comparer les portefeuilles"));
    await screen.findByRole("link", { name: "Yens" });
    const shown = await screen.findByRole("button", { name: /^Affiché « Croissance »$/ });
    expect(shown).toHaveAttribute("aria-current", "true");
    expect(shown).not.toHaveAttribute("aria-pressed");
    expect(shown).toHaveTextContent(/^Affiché/);
    const other = screen.getByRole("button", { name: /^Afficher « Yens »$/ });
    expect(other).not.toHaveAttribute("aria-current");
  });

  it("explique une panne et propose de réessayer", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      [LIST_ROUTE]: () =>
        jsonResponse(503, {
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Le service est momentanément indisponible.",
        }),
    });
    await renderAppAt("/portfolios");

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Impossible d'afficher vos portefeuilles")).toBeInTheDocument();
    expect(within(alert).getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("n'ouvre pas l'écran à un rôle sans portefeuille", async () => {
    stubPlatform({ ...sessionHandlers(ANALYST) });
    await renderAppAt("/portfolios");

    expect(await screen.findByText(/Accès non autorisé|n'avez pas accès/)).toBeInTheDocument();
  });
});
