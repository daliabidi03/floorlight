import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers } from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

import { METHOD_ANCHORS } from "../utils/methods";

function details(name: RegExp): HTMLDetailsElement {
  const summary = screen.getByRole("heading", { level: 3, name }).closest("details");
  if (summary === null) {
    throw new Error("famille de sources introuvable");
  }
  return summary;
}

import { PEXELS_MEDIA } from "../utils/credits";

describe("Sources et méthodologie (ADR-029 D4)", () => {
  // jsdom ne fait pas défiler la page : le défilement vers l'ancre est simplement enregistré
  const scrollIntoView = vi.fn();
  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    scrollIntoView.mockClear();
  });

  it("réunit les crédits : la vidéo de l'accueil, son auteur et sa licence (EXT-19)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/sources");

    const credits = await screen.findByRole("region", { name: "Crédits" });
    expect(within(credits).getByRole("link", { name: "Lam Bill, sur Pexels" })).toHaveAttribute(
      "href",
      "https://www.pexels.com/video/hong-kong-city-at-night-7206746/",
    );
    // La vidéo de fin, celle de la connexion (EXT-67), puis les autres médias, crédités un à un (ADR-116)
    expect(within(credits).getAllByText(/Licence Pexels/)).toHaveLength(3);
    for (const media of PEXELS_MEDIA) {
      expect(
        within(credits).getByRole("link", { name: `${media.author}, sur Pexels` }),
      ).toHaveAttribute("href", media.url);
    }
    expect(within(credits).getByText(/Bodoni Moda, Caveat Brush/)).toBeInTheDocument();
    expect(
      within(credits).getByRole("link", { name: "Tima Miroshnichenko, sur Pexels" }),
    ).toHaveAttribute("href", "https://www.pexels.com/video/financial-market-7579577/");
    expect(within(credits).getByText(/TradingView Lightweight Charts/)).toBeVisible();
    // Le logo n'est plus sur les graphiques : la licence exige ce lien ici (ADR-001)
    expect(
      within(credits).getByRole("link", { name: "https://www.tradingview.com/" }),
    ).toHaveAttribute("href", "https://www.tradingview.com/");
    // La photo du bandeau « En pleine lumière » : auteur, licence liée, retouches dites (EXT-92)
    expect(
      within(credits).getByRole("link", { name: "Georgio, via Wikimedia Commons" }),
    ).toHaveAttribute(
      "href",
      "https://commons.wikimedia.org/wiki/File:NYSE_lit_up_at_night_(3122761205).jpg",
    );
    expect(within(credits).getByRole("link", { name: "Simple Icons" })).toHaveAttribute(
      "href",
      "https://simpleicons.org/",
    );
    expect(within(credits).getByRole("link", { name: "CC BY 2.0" })).toHaveAttribute(
      "href",
      "https://creativecommons.org/licenses/by/2.0/deed.fr",
    );
    // Une liste de définitions ne contient que des groupes « terme, définition » (axe,
    // definition-list) : les images d'archives ont leur propre titre et leur liste, à côté
    for (const list of credits.querySelectorAll("dl")) {
      for (const group of list.children) {
        const tags = [...group.children].map((child) => child.tagName);
        expect(tags.every((tag) => tag === "DT" || tag === "DD")).toBe(true);
      }
    }
    expect(
      within(credits).getByRole("heading", { name: "Images d'archives (Wikimedia Commons)" }),
    ).toBeVisible();
  });

  it("dit la nature de chaque chiffre, puis chaque source par famille, avec sa licence et son lien", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/sources");

    expect(
      screen.getByRole("heading", { level: 1, name: "Sources et méthodologie" }),
    ).toBeInTheDocument();
    for (const badge of ["Réel différé", "Statistique officielle", "Calculé", "Simulé"]) {
      expect(screen.getAllByText(badge).length).toBeGreaterThan(0);
    }
    expect(document.getElementById("cours-reserves")).toHaveTextContent(
      "Cours visibles après connexion.",
    );

    // Chaque famille s'ouvre à la demande
    const providers = await screen.findByRole("heading", { level: 3, name: /Cours en séance/ });
    expect(providers).toHaveTextContent("1 source");
    expect(details(/Cours en séance/)).not.toHaveAttribute("open");
    await userEvent.click(providers);
    expect(details(/Cours en séance/)).toHaveAttribute("open");
    expect(
      within(details(/Cours en séance/)).getByText(
        "Interrogé par paliers pendant la séance ; retard publié par chaque place.",
      ),
    ).toBeInTheDocument();

    // Les autres sont repliées, leurs premiers noms dans le résumé ; un clic en ouvre une
    const datasets = details(/Jeux de données/);
    expect(datasets).not.toHaveAttribute("open");
    expect(datasets.querySelector("summary")).toHaveTextContent(
      "Banque centrale européenne, courbe AAA de la zone euro",
    );
    await userEvent.click(within(datasets).getByRole("heading", { name: /Jeux de données/ }));
    expect(datasets).toHaveAttribute("open");
    const ecb = within(datasets).getByRole("link", {
      name: /^Banque centrale européenne, courbe AAA de la zone euro/,
    });
    expect(ecb).toHaveTextContent("(nouvel onglet)");
    expect(ecb).toHaveAttribute("target", "_blank");
    expect(ecb).toHaveAttribute("rel", "noopener noreferrer");
    expect(
      within(datasets).getByText(
        "Réutilisation libre avec mention de la source (politique de la BCE)",
      ),
    ).toBeInTheDocument();
  });

  it("chaque méthode a son ancre, destination des liens « source » de l'accueil", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/sources");

    await screen.findByRole("heading", { level: 3, name: /Cours en séance/ });
    for (const anchor of Object.values(METHOD_ANCHORS)) {
      expect(document.getElementById(anchor)).not.toBeNull();
    }
  });

  it("une méthode se déplie ; celle qu'un lien vise arrive ouverte (EXT-97)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    const [first, second] = Object.values(METHOD_ANCHORS);
    await renderAppAt(`/sources#${String(first)}`);

    await screen.findByRole("heading", { level: 3, name: /Cours en séance/ });
    expect(document.getElementById(String(first))).toHaveAttribute("open");
    expect(document.getElementById(String(second))).not.toHaveAttribute("open");
  });

  it("un lien vers une famille l'ouvre", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers() });
    await renderAppAt("/sources#groupe-model");

    await screen.findByRole("heading", { level: 3, name: /Calculs de Floorlight/ });
    expect(details(/Calculs de Floorlight/)).toHaveAttribute("open");
    expect(scrollIntoView).toHaveBeenCalled();
    expect(details(/Jeux de données/)).not.toHaveAttribute("open");
  });

  it("une liste illisible le dit, et les badges et méthodes restent lisibles", async () => {
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homeHandlers({
        "GET /api/v1/market/public/sources": () =>
          jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
      }),
    });
    await renderAppAt("/sources");

    expect(await screen.findByText(/La liste des sources n'a pas pu être lue/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Les chiffres calculés par Floorlight" }),
    ).toBeInTheDocument();
  });
});
