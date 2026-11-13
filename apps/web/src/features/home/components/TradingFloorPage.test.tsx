import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { bodiesSentTo, fakeRiskPreview, homeHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

// Les chapitres 01 à 04 sont un fichier JavaScript à part (chargé après l'ouverture) : le module
// est chargé d'avance, les tests portent sur leur contenu, pas sur le temps de téléchargement.
import "./HomeStory";

const STAGES_TIMEOUT = { timeout: 3000 };

/** Les chapitres 01 à 04 arrivent juste après l'ouverture (fichier JavaScript à part). */
function chapter(name: string | RegExp) {
  return screen.findByRole("region", { name });
}

describe("le récit de la salle de marché (ADR-015)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("raconte une vraie salle de marché en quatre chapitres, avec un sommaire (EXT-97)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover/trading-floor");

    expect(
      screen.getByRole("heading", { level: 1, name: "La salle de marché" }),
    ).toBeInTheDocument();
    const contents = screen.getByRole("navigation", { name: "Sommaire" });
    expect(
      within(contents)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["01Trois bureaux", "02Les métiers", "03La vie d'un ordre", "04Le rôle du risque"]);
    expect(within(contents).getByRole("link", { name: /Le rôle du risque/ })).toHaveAttribute(
      "href",
      "#le-risque",
    );
    // Une page de contenu : pas d'inscription en tête, elle vient à la fin du récit (B2)
    const opening = screen.getByRole("region", { name: "La salle de marché" });
    expect(within(opening).queryByRole("link", { name: "S'inscrire" })).not.toBeInTheDocument();
    const closing = screen.getByRole("region", { name: "À vous de passer un ordre" });
    expect(within(closing).getByRole("link", { name: "S'inscrire" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(within(closing).getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("les trois bureaux en schéma, les métiers en photographies (EXT-97)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover/trading-floor");

    const offices = await chapter("Trois bureaux");
    expect(
      within(offices)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
        .filter((text) => text.includes("office")),
    ).toHaveLength(3);
    expect(within(offices).getByText("Contenu pédagogique")).toBeInTheDocument();
    const trades = within(await chapter("Les métiers")).getByRole("list", {
      name: "Les métiers de la salle",
    });
    expect(within(trades).getAllByRole("img")).toHaveLength(6);
    expect(within(trades).getByText("Gestionnaire des risques")).toBeInTheDocument();
  });

  it("la vie d'un ordre en six étapes ; le délai de règlement cite ses sources officielles (EXT-97)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover/trading-floor");

    const life = within(await chapter("La vie d'un ordre")).getByRole("list", {
      name: "La vie d'un ordre",
    });
    expect(within(life).getAllByRole("listitem")).toHaveLength(6);
    const sec = within(life).getByRole("link", { name: /SEC/ });
    expect(sec).toHaveAttribute("href", "https://www.sec.gov/news/press-release/2023-29");
    expect(sec).toHaveAttribute("target", "_blank");
    expect(within(life).getByRole("link", { name: /ESMA/ })).toHaveAttribute(
      "href",
      "https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/csdr-0",
    );
  });

  it("l'ordre : contrôle du risque d'abord, puis exécution payée sur le capital de core-api", async () => {
    const fetchSpy = stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover/trading-floor");

    const order = await chapter("La vie d'un ordre");
    // Les étapes s'allument l'une après l'autre : on attend la dernière, le portefeuille
    const stages = within(order).getByRole("list", { name: "Étapes de l'ordre" });
    expect(
      await within(stages).findByText(/100 actions, valeur 10 000,00/, {}, STAGES_TIMEOUT),
    ).toBeInTheDocument();
    expect(within(stages).getByText("exécuté à 100,03 USD")).toBeInTheDocument();
    expect(within(stages).getByText(/100 000,00 USD → 89 987,00 USD/)).toBeInTheDocument();
    expect(within(stages).getByText(/-13,00 USD/)).toBeInTheDocument();
    expect(bodiesSentTo(fetchSpy, "POST", "/api/v1/market/public/demo/execution")).toEqual([
      { quantity: "100", price: "100", cash: "100000" },
    ]);
    // La volatilité du modèle du moteur sert au contrôle du risque
    expect(bodiesSentTo(fetchSpy, "POST", "/api/v1/public/risk-preview")).toContainEqual({
      quantity: 100,
      price: 100,
      annualVolatility: 0.19,
    });
  });

  it("l'ordre : un feu rouge bloque l'ordre, qui n'est jamais exécuté", async () => {
    const fetchSpy = stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers({
        "POST /api/v1/public/risk-preview": () =>
          jsonResponse(
            200,
            fakeRiskPreview({
              light: "RED",
              score: 100,
              reasons: ["Bloqué : Action de démonstration : 70,0 % du portefeuille."],
            }),
          ),
      }),
    });
    await renderAppAt("/discover/trading-floor");

    const stages = within(await chapter("La vie d'un ordre")).getByRole("list", {
      name: "Étapes de l'ordre",
    });
    expect(
      await within(stages).findByText(/Bloqué : Action de démonstration/, {}, STAGES_TIMEOUT),
    ).toBeInTheDocument();
    expect(within(stages).getByText("non exécuté : l'ordre est bloqué")).toBeInTheDocument();
    expect(bodiesSentTo(fetchSpy, "POST", "/api/v1/market/public/demo/execution")).toEqual([]);
  });

  it("le risque : bouger la volatilité redemande le feu et la VaR au serveur", async () => {
    const fetchSpy = stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover/trading-floor");

    const risk = await chapter("Le rôle du risque");
    expect((await within(risk).findAllByText(/Feu vert/)).length).toBeGreaterThan(0);
    fireEvent.change(within(risk).getByLabelText("Volatilité annuelle"), {
      target: { value: "40" },
    });

    await waitFor(() => {
      expect(bodiesSentTo(fetchSpy, "POST", "/api/v1/public/risk-preview")).toContainEqual({
        quantity: 300,
        price: 100,
        annualVolatility: 0.4,
      });
    });
    expect(within(risk).getByRole("slider", { name: "Volatilité annuelle" })).toHaveAttribute(
      "aria-valuetext",
      "40 %",
    );
  });

  it("pied de page : l'avertissement, les sources officielles et leur page (ADR-033 D7)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover/trading-floor");

    const footer = await screen.findByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: "Sources et méthodologie" })).toHaveAttribute(
      "href",
      "/sources",
    );
    expect(
      within(footer).getByText(/aucun conseil en investissement\. Les prix sont réels/),
    ).toBeInTheDocument();
  });

  it("une démonstration en panne le dit, et propose de réessayer", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers({
        "POST /api/v1/public/risk-preview": () =>
          jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
      }),
    });
    await renderAppAt("/discover/trading-floor");

    const risk = await chapter("Le rôle du risque");
    expect(
      await within(risk).findByText("Le feu de risque n'a pas pu être calculé."),
    ).toBeInTheDocument();
    expect(within(risk).getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
