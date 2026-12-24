import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ANALYST_PERMISSIONS,
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { fakeCommandCenter, fakeMoveEvent } from "@/test/fake-command-center";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const ANALYST = fakeAccount({ roles: ["ANALYST"], permissions: ANALYST_PERMISSIONS });
const ROUTE = "GET /api/v1/dashboard/command-center";

async function openCommandCenter(
  account: typeof TRADER,
  handler: FakeHandler,
  roleHandlers: Record<string, FakeHandler> = {},
  path = "/dashboard",
) {
  stubPlatform({
    ...sessionHandlers(account),
    ...marketHandlers(),
    ...quoteHandlers(),
    ...roleHandlers,
    [ROUTE]: handler,
  });
  await renderAppAt(path);
}

describe("Financial Command Center (EXT-243, partie B)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre trois blocs, dans l'ordre de la décision : capital, prochaine étape, marchés", async () => {
    await openCommandCenter(TRADER, () => jsonResponse(200, fakeCommandCenter()));

    const pulse = await screen.findByRole("region", { name: "Les marchés aujourd'hui" });
    expect(within(pulse).getByText("Régime haussier modéré")).toBeInTheDocument();
    expect(within(pulse).getByText("Calculé")).toBeInTheDocument();
    expect(within(pulse).getByText("TUNINDEX")).toBeInTheDocument();
    expect(within(pulse).getByText(/579 hausses/)).toBeInTheDocument();

    const position = screen.getByRole("region", { name: "Votre position" });
    expect(within(position).getByText(/100\s290/)).toBeInTheDocument();
    expect(within(position).getByText("Risque 1 jour")).toBeInTheDocument();

    const next = screen.getByRole("region", { name: "Votre prochaine étape" });
    expect(within(next).getAllByRole("link")[0]).toHaveTextContent("Reprendre la leçon");

    expect(
      screen.getAllByRole("region").map((zone) => zone.getAttribute("aria-labelledby")),
    ).toEqual(expect.arrayContaining(["zone-position", "zone-next"]));
    expect(position.compareDocumentPosition(pulse) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Radar" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Espace d'intelligence" })).toBeNull();
  });

  it("garde le Radar et l'espace d'intelligence dans la vue détaillée", async () => {
    await openCommandCenter(
      TRADER,
      () => jsonResponse(200, fakeCommandCenter()),
      {},
      "/dashboard?vue=detail",
    );

    const radar = await screen.findByRole("region", { name: "Radar" });
    expect(
      within(radar).getByText("HP Inc. +11,49 %, plus forte hausse du jour"),
    ).toBeInTheDocument();
    expect(within(radar).getByRole("link", { name: /Tout le fil/ })).toHaveAttribute(
      "href",
      "/notifications",
    );

    const intelligence = screen.getByRole("region", { name: "Espace d'intelligence" });
    // Sans analyse encore, chaque aperçu est un exemple, et le dit
    expect(within(intelligence).getAllByText("Exemple").length).toBeGreaterThan(0);
  });

  it("une zone dont le service ne répond pas le dit, et les autres s'affichent", async () => {
    await openCommandCenter(TRADER, () => jsonResponse(200, fakeCommandCenter({ pulse: null })));

    expect(
      await screen.findByText("Pouls des marchés : données indisponibles pour le moment."),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Votre position" })).toBeInTheDocument();
  });

  it("distingue le titre d’un article cité de l’explication en français", async () => {
    const title = "Here Are 5 Stocks I'm Loading Up On";
    const radar = [
      fakeMoveEvent({
        kind: "NEWS",
        subject: "KO",
        move: null,
        news: {
          title,
          publisher: "Yahoo Finance",
          publishedAt: "2026-11-27T21:15:00Z",
          tone: "neutral",
          link: null,
        },
      }),
    ];
    await openCommandCenter(
      TRADER,
      () => jsonResponse(200, fakeCommandCenter({ radar })),
      {},
      "/dashboard?vue=detail",
    );

    const panel = await screen.findByRole("region", { name: "Radar" });
    expect(within(panel).getByText(title, { selector: "cite[data-external-title]" })).toBeVisible();
    expect(within(panel).getByText(/Ton neutre · Yahoo Finance/)).toBeVisible();
  });

  it("une lecture en échec propose de réessayer", async () => {
    await openCommandCenter(TRADER, () => jsonResponse(500, { title: "Erreur" }));

    expect(
      await screen.findByText(/Le tableau de bord ne s'est pas chargé/, undefined, {
        timeout: 5000,
      }),
    ).toBeInTheDocument();
  });

  it("un analyste garde le Pouls et le Radar en tête, sans zone de position", async () => {
    await openCommandCenter(ANALYST, () =>
      jsonResponse(200, fakeCommandCenter({ position: null, nextSteps: [] })),
    );

    expect(
      await screen.findByRole("region", { name: "Les marchés aujourd'hui" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Radar" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Votre position" })).toBeNull();
  });

  it("l'analyste lit son dernier stress test avant les marchés ; le détail n'est pas lu", async () => {
    const comparison = vi.fn<FakeHandler>(() => jsonResponse(200, null));
    await openCommandCenter(
      ANALYST,
      () => jsonResponse(200, fakeCommandCenter({ position: null, nextSteps: [] })),
      {
        "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, []),
        "GET /api/v1/risk-lab/scenarios": comparison,
      },
    );

    const hero = await screen.findByRole("region", { name: "Votre dernier stress test" });
    expect(await within(hero).findByText("Aucun test lancé")).toBeInTheDocument();
    const steps = screen.getByRole("region", { name: "À faire" });
    expect(
      within(steps)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/stress-testing", "/stress-testing/scenarios-and-thresholds", "/actuarial"]);
    const pulse = await screen.findByRole("region", { name: "Les marchés aujourd'hui" });
    expect(hero.compareDocumentPosition(pulse) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(comparison).not.toHaveBeenCalled();
  });

  it("la carte de l'analyste dit une lecture en échec et propose de réessayer", async () => {
    await openCommandCenter(
      ANALYST,
      () => jsonResponse(200, fakeCommandCenter({ position: null, nextSteps: [] })),
      { "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(404, { title: "Erreur" }) },
    );

    const hero = await screen.findByRole("region", { name: "Votre dernier stress test" });
    expect(
      await within(hero).findByRole("button", { name: "Réessayer" }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });
});
