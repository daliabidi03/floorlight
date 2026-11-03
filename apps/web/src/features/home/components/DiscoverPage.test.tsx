import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { bodiesSentTo, fakePulse, fakeRiskPreview, homeHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

// Les chapitres 01 à 07 sont un fichier JavaScript à part (chargé après l'ouverture) : le module
// est chargé d'avance, les tests portent sur leur contenu, pas sur le temps de téléchargement.
import "./HomeStory";

const STAGES_TIMEOUT = { timeout: 3000 };

/** Les chapitres 01 à 07 arrivent juste après l'ouverture (fichier JavaScript à part). */
function chapter(name: string | RegExp) {
  return screen.findByRole("region", { name });
}

describe("page Découvrir, le récit de la salle de marché (ADR-015)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("raconte la salle de marché en chapitres numérotés, avec un sommaire", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover");

    expect(
      screen.getByRole("heading", { level: 1, name: "Comment fonctionne une salle de marché" }),
    ).toBeInTheDocument();
    const contents = screen.getByRole("navigation", { name: "Sommaire" });
    expect(
      within(contents)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual([
      "01Le prix",
      "02L'ordre",
      "03Le risque",
      "04L'apprentissage",
      "05L'IA et l'explicabilité",
      "06Les banques sous stress et l'assurance",
      "07Sous le capot",
    ]);
    expect(within(contents).getByRole("link", { name: /Le risque/ })).toHaveAttribute(
      "href",
      "#le-risque",
    );
    // Une page de contenu : pas d'inscription en tête, elle vient à la fin du récit (B2)
    const opening = screen.getByRole("region", { name: "Comment fonctionne une salle de marché" });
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

  it("le prix : la trajectoire du moteur, avec les vrais paramètres du modèle et son badge", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover");

    const price = await chapter("Le prix");
    expect(await within(price).findByText("6,00 % par an")).toBeInTheDocument();
    expect(within(price).getByText("19,00 % par an")).toBeInTheDocument();
    expect(within(price).getByText("Simulé")).toBeInTheDocument();
    expect(within(price).getByText(/journées de bourse simulées en base 100/)).toHaveTextContent(
      "modèle de Coca-Cola dans le moteur",
    );
  });

  it("l'ordre : contrôle du risque d'abord, puis exécution payée sur le capital de core-api", async () => {
    const fetchSpy = stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover");

    const order = await chapter("L'ordre");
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
    await renderAppAt("/discover");

    const stages = within(await chapter("L'ordre")).getByRole("list", {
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
    await renderAppAt("/discover");

    const risk = await chapter("Le risque");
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

  it("l'apprentissage : le glossaire central se cherche en direct ; l'Académie est annoncée", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover");

    const learning = await chapter("L'apprentissage");
    expect(
      await within(learning).findByRole("heading", { level: 3, name: "Fourchette (spread)" }),
    ).toBeInTheDocument();
    await userEvent.type(within(learning).getByLabelText("Cherchez une notion"), "volatilite");

    const found = within(learning).getByRole("list", { name: "Notions trouvées" });
    for (const item of within(found).getAllByRole("listitem")) {
      expect(item.textContent.toLowerCase()).toMatch(/volatilit/);
    }
    expect(within(learning).getByText("L'Académie : à venir, en Phase 6")).toBeInTheDocument();
  });

  it("l'IA, les banques et l'assurance : annoncées à venir, sans aucun résultat", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover");

    expect(
      within(await chapter("L'IA et l'explicabilité")).getByText("À venir · Phase 7"),
    ).toBeInTheDocument();
    expect(
      within(await chapter("Les banques sous stress et l'assurance")).getByText(
        "À venir · Phases 8 et 9",
      ),
    ).toBeInTheDocument();
  });

  it("sous le capot : les mesures de Prometheus, une mesure absente n'est jamais zéro", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers({
        "GET /api/v1/market/public/pulse": () => jsonResponse(200, fakePulse()),
      }),
    });
    await renderAppAt("/discover");

    const engine = await chapter("Sous le capot");
    expect(await within(engine).findByText("9,5")).toBeInTheDocument();
    expect(within(engine).getByText("78 ms")).toBeInTheDocument();
    expect(within(engine).getByText("pas encore mesuré")).toBeInTheDocument();
    expect(within(engine).getByText("2 sur 3")).toBeInTheDocument();
    const services = within(engine).getByRole("list", { name: "État des services" });
    expect(within(services).getByText("risk-lab").parentElement).toHaveTextContent("hors ligne");
    expect(within(engine).getByText(/moins de 78 ms/)).toBeInTheDocument();
  });

  it("pied de page : l'avertissement, et les sources sur leur propre page (ADR-029 D4)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/discover");

    const footer = await screen.findByRole("contentinfo");
    // Plus de liste de sources dans le pied de page : elles ont leur page, avec leur méthode
    expect(
      within(footer).queryByRole("region", { name: "Sources officielles citées" }),
    ).not.toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: "D'où viennent les données" })).toHaveAttribute(
      "href",
      "/sources",
    );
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
        "GET /api/v1/market/public/demo/price-path": () =>
          jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
      }),
    });
    await renderAppAt("/discover");

    const price = await chapter("Le prix");
    expect(
      await within(price).findByText(
        "La trajectoire n'a pas pu être calculée par le moteur de marché.",
      ),
    ).toBeInTheDocument();
    expect(within(price).getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
