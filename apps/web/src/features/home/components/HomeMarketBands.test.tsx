import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { FAKE_COURSES } from "@/test/fake-academy";
import {
  fakeMovers,
  fakeOverviewItem,
  fakeVisitorSummary,
  homeHandlers,
  overviewHandlers,
} from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

function homePlatform(overrides = {}) {
  return {
    ...homeHandlers(),
    ...overviewHandlers(),
    "GET /api/v1/public/academy": () => jsonResponse(200, FAKE_COURSES),
    ...overrides,
  };
}

function spaces(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ");
}

describe("accueil : résumé des marchés et économie (EXT-90)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("un visiteur voit les indices chiffrés en cartes, les autres « visibles après connexion »", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homePlatform() });
    await renderAppAt("/");

    const summary = await screen.findByRole("region", { name: "Résumé des marchés" });
    const indices = await within(summary).findByRole("list", { name: "Grands indices" });
    // Le TUNINDEX simulé : valeur, variation, nature et jour du chiffre
    expect(spaces(indices.textContent)).toContain("TUNINDEX9 090,00 TND");
    expect(within(indices).getByText("Simulé")).toBeInTheDocument();
    expect(within(indices).getByText("au 30/10/2026")).toBeInTheDocument();
    // Le S&P 500 réservé par son fournisseur : nommé, sans aucun chiffre
    expect(within(indices).getByText("S&P 500")).toBeInTheDocument();
    expect(within(indices).getByRole("link", { name: "visible après connexion" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(spaces(indices.textContent)).not.toMatch(/5 100/);
  });

  it("dit pourquoi le seul indice montré à un visiteur est simulé, avant lui (EXT-241, V-07)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homePlatform() });
    await renderAppAt("/");

    const summary = await screen.findByRole("region", { name: "Résumé des marchés" });
    const reason = await within(summary).findByText(
      /Les grands indices réels sont visibles après connexion : leur fournisseur le demande\. Ici, seul le TUNINDEX, simulé faute de source autorisée/,
    );
    const indices = within(summary).getByRole("list", { name: "Grands indices" });
    // La phrase vient avant les cartes : on la lit avant le chiffre simulé
    expect(reason.compareDocumentPosition(indices) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("classe les hausses et les baisses, date et source chaque taux à 10 ans", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homePlatform() });
    await renderAppAt("/");

    const gainers = await screen.findByRole("region", { name: "Plus fortes hausses" });
    expect(await within(gainers).findByRole("link", { name: "Amen Bank" })).toHaveAttribute(
      "href",
      "/markets/AB",
    );
    expect(spaces(gainers.textContent)).toContain("+5,00 %");
    const losers = screen.getByRole("region", { name: "Plus fortes baisses" });
    expect(within(losers).getByText("Air Liquide Tunisie")).toBeInTheDocument();
    const rates = screen.getByRole("region", { name: "Taux à 10 ans" });
    expect(spaces(rates.textContent)).toContain("4,52 %");
    expect(spaces(rates.textContent)).toContain("+0,05 pt");
    expect(within(rates).getByText("Statistique officielle")).toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Résumé des marchés" });
    expect(spaces(summary.textContent)).toContain("885 autres sont visibles après connexion");
  });

  it("un classement fait d'obligations seulement le dit dans son titre", async () => {
    const bond = fakeOverviewItem({
      symbol: "BUND-2056",
      name: "Bund 3 % 2056",
      assetClass: "BOND",
      provider: "OFFICIAL_CURVE",
      unit: "EUR",
      hasSyntheticHistory: false,
    });
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homePlatform({
        "GET /api/v1/market/public/overview/movers": () =>
          jsonResponse(200, fakeMovers({ gainers: [bond], losers: [bond] })),
      }),
    });
    await renderAppAt("/");

    expect(
      await screen.findByRole("region", { name: "Plus fortes hausses des obligations" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Plus fortes baisses des obligations" }),
    ).toBeInTheDocument();
  });

  it("sans baisse parmi les obligations mesurées, le dit sans laisser croire au marché entier (EXT-241, V-10)", async () => {
    const bond = fakeOverviewItem({
      symbol: "BUND-2056",
      name: "Bund 3 % 2056",
      assetClass: "BOND",
      provider: "OFFICIAL_CURVE",
      unit: "EUR",
      hasSyntheticHistory: false,
    });
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homePlatform({
        "GET /api/v1/market/public/overview/movers": () =>
          jsonResponse(200, fakeMovers({ gainers: [bond], losers: [], mostVolatile: [bond] })),
      }),
    });
    await renderAppAt("/");

    const losers = await screen.findByRole("region", {
      name: "Plus fortes baisses des obligations",
    });
    expect(
      within(losers).getByText("Aucune obligation mesurée en baisse aujourd'hui."),
    ).toBeInTheDocument();
  });

  it("donne les chiffres officiels de chaque zone, avec période et source liée", async () => {
    // Le calendrier d'essai publie le 29/10/2026 à 12:30 UTC : « À venir » ne montre que ce qui
    // n'est pas encore publié (EXT-241, V-44), l'horloge est donc avant cette heure
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-29T08:00:00Z") });
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homePlatform() });
    await renderAppAt("/");

    const economy = await screen.findByRole("region", { name: "Économie" });
    const zones = await within(economy).findByRole("list", { name: "Chiffres par zone" });
    const unitedStates = within(zones).getByRole("heading", { name: "États-Unis" }).closest("li");
    expect(unitedStates).not.toBeNull();
    const row = within(unitedStates as HTMLElement)
      .getByText("Chômage")
      .closest("div") as HTMLElement;
    expect(spaces(row.textContent)).toBe("Chômage4,2 %sept. 2026, OCDE");
    expect(within(row).getByRole("link", { name: "OCDE" })).toHaveAttribute(
      "href",
      "https://data-explorer.oecd.org",
    );
    // Le taux de la BCT est réservé aux inscrits ; un chiffre absent n'est jamais inventé
    const tunisia = within(zones).getByRole("heading", { name: "Tunisie" }).closest("li");
    expect(
      within(tunisia as HTMLElement).getByRole("link", { name: "visible après connexion" }),
    ).toBeInTheDocument();
    const sources = within(economy).getByRole("region", { name: "Sources" });
    expect(spaces(sources.textContent)).toContain("relevé le 28/10/2026");
    // Les calendriers cités dans « À venir » sont aussi des sources de la bande
    expect(within(sources).getByRole("link", { name: "BEA" })).toBeInTheDocument();
    const coming = within(economy).getByRole("region", { name: "À venir" });
    expect(within(coming).getByText("PIB des États-Unis")).toBeInTheDocument();
    expect(spaces(coming.textContent)).toContain("date provisoire");
  });

  it("une personne connectée voit le taux de chaque indice, sans mention réservée", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount()), ...homePlatform() });
    await renderAppAt("/");

    const summary = await screen.findByRole("region", { name: "Résumé des marchés" });
    const indices = await within(summary).findByRole("list", { name: "Grands indices" });
    expect(spaces(indices.textContent)).toContain("S&P 5005 100,00 USD");
    expect(within(indices).queryByText("visible après connexion")).not.toBeInTheDocument();
  });

  it("une lecture en échec le dit et propose de réessayer", async () => {
    const user = userEvent.setup();
    let calls = 0;
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homePlatform({
        "GET /api/v1/market/public/overview/summary": () => {
          calls += 1;
          return jsonResponse(503, { title: "Indisponible", status: 503 });
        },
      }),
    });
    await renderAppAt("/");

    const summary = await screen.findByRole("region", { name: "Résumé des marchés" });
    expect(await within(summary).findByText(/Les marchés n'ont pas pu être lus/)).toBeVisible();
    const before = calls;
    await user.click(within(summary).getByRole("button", { name: "Réessayer" }));
    expect(calls).toBeGreaterThan(before);
  });

  it("sans réponse de l'API, montre les dernières valeurs connues avec leur date (EXT-92)", async () => {
    // Une première visite reçoit les chiffres : ce navigateur les garde
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homePlatform() });
    const first = await renderAppAt("/");
    const summary = await screen.findByRole("region", { name: "Résumé des marchés" });
    await within(summary).findByRole("list", { name: "Grands indices" });
    first.unmount();

    // La visite suivante : le moteur de marché ne répond plus
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homePlatform({
        "GET /api/v1/market/public/overview/summary": () =>
          jsonResponse(503, { title: "Indisponible", status: 503 }),
        "GET /api/v1/market/public/overview/movers": () =>
          jsonResponse(503, { title: "Indisponible", status: 503 }),
      }),
    });
    await renderAppAt("/");
    const again = await screen.findByRole("region", { name: "Résumé des marchés" });
    expect(await within(again).findByRole("list", { name: "Grands indices" })).toBeVisible();
    expect(within(again).getByText(/^Dernières valeurs connues, reçues le /)).toBeVisible();
    expect(within(again).queryByText(/n'ont pas pu être lus/)).not.toBeInTheDocument();
  });

  it("pendant la lecture, la bande garde la place de ses cartes (EXT-92)", async () => {
    let answer: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => {
      answer = resolve;
    });
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...homePlatform({
        "GET /api/v1/market/public/overview/summary": async () => {
          await slow;
          return jsonResponse(200, fakeVisitorSummary());
        },
      }),
    });
    await renderAppAt("/");

    const summary = await screen.findByRole("region", { name: "Résumé des marchés" });
    expect(await within(summary).findByText("Lecture des marchés…")).toBeInTheDocument();
    expect(summary.querySelector("[aria-busy='true'] .d-index--skeleton")).not.toBeNull();
    answer();
    expect(await within(summary).findByRole("list", { name: "Grands indices" })).toBeVisible();
  });

  it("les cartes arrivées après l'accueil apparaissent aussi, jamais laissées invisibles (EXT-92)", async () => {
    let answer: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const handlers = homePlatform();
    stubPlatform({
      ...ANONYMOUS_HANDLERS,
      ...handlers,
      "GET /api/v1/market/public/overview/summary": async () => {
        await slow;
        return jsonResponse(200, fakeVisitorSummary());
      },
    });
    await renderAppAt("/");
    const summary = await screen.findByRole("region", { name: "Résumé des marchés" });
    await within(summary).findByText("Lecture des marchés…");

    answer();
    const indices = await within(summary).findByRole("list", { name: "Grands indices" });
    // Chaque carte marquée pour apparaître reçoit `data-in` : sans lui, elle reste à opacité 0
    await waitFor(() => {
      const cards = [...indices.querySelectorAll("[data-rev]")];
      expect(cards.length).toBeGreaterThan(0);
      expect(cards.filter((card) => !card.hasAttribute("data-in"))).toEqual([]);
    });
  });
});
