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
import { FAKE_RUN_FINISHED, FAKE_RUN_STARTED, scenarioHandlers } from "@/test/fake-scenarios";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const RUN_PATH = `/academy/scenarios/runs/${FAKE_RUN_STARTED.id}`;

/** Espaces insécables de fr-FR remplacées, pour chercher un texte écrit. */
function plain(text: string | null): string {
  return (text ?? "").replace(/\u202f|\u00a0/g, " ");
}

function open(path: string, handlers: Record<string, FakeHandler> = {}) {
  stubPlatform({ ...sessionHandlers(TRADER), ...scenarioHandlers(), ...handlers });
  return renderAppAt(path);
}

/** Attente d'un écran chargé à la demande (même convention que DashboardPage.test.tsx). */
const LAZY_SCREEN_WAIT = { timeout: 5000 };

describe("Scénarios de marché (FOR-05)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("propose cinq scénarios, chacun avec son objectif et sa durée, et mes parties", async () => {
    await open("/academy/scenarios");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Scénarios de marché" }),
    ).toBeVisible();
    // Les cartes arrivent avec la liste des scénarios, après le titre de la page
    expect(await screen.findByRole("heading", { level: 3, name: "Le krach" })).toBeVisible();
    for (const title of [
      "La hausse brutale des taux",
      "La bulle",
      "Le flash crash",
      "La crise de liquidité",
    ]) {
      expect(screen.getByRole("heading", { level: 3, name: title })).toBeVisible();
    }
    expect(
      screen.getByText(/Ne jamais perdre plus de 10 % depuis le plus haut\./, {
        normalizer: (text) => plain(text),
      }),
    ).toBeVisible();
    const runs = await screen.findByRole("table", { name: "Mes parties" });
    expect(plain(within(runs).getByText(/^Objectif tenu/).textContent)).toBe(
      "Objectif tenu, -4,8 %",
    );
  });

  it("commencer un scénario ouvre la partie, au départ", async () => {
    const user = userEvent.setup();
    await open("/academy/scenarios");

    await user.click(await screen.findByRole("button", { name: "Jouer Le krach" }));

    // L'écran de la partie est chargé à la demande : sous forte charge, son fichier arrive après la
    // seconde d'attente par défaut (échec du 12/11/2026 à une charge de 45)
    expect(
      await screen.findByText("Départ, avant la séance 1 sur 20", {}, LAZY_SCREEN_WAIT),
    ).toBeVisible();
    expect(screen.getByText(/Les actions montent depuis cinq ans/)).toBeVisible();
  });

  it("sans scénarios, l'écran le dit et propose de réessayer", async () => {
    await open("/academy/scenarios", {
      "GET /api/v1/market/scenarios": () =>
        jsonResponse(422, { status: 422, detail: "Le moteur de marché est indisponible." }),
    });

    expect(await screen.findByText("Le moteur de marché est indisponible.")).toBeVisible();
  });
});

describe("Une partie de scénario (FOR-05)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("passe un ordre, joue cinq séances, et ne révèle que les nouvelles déjà arrivées", async () => {
    const user = userEvent.setup();
    await open(RUN_PATH);

    // L'écran de la partie est chargé à la demande : sous forte charge, son fichier arrive après la
    // seconde d'attente par défaut (échec du 12/11/2026 à une charge de 45)
    expect(
      await screen.findByText("Départ, avant la séance 1 sur 20", {}, LAZY_SCREEN_WAIT),
    ).toBeVisible();
    await user.selectOptions(screen.getByRole("combobox", { name: "Actif" }), "ACTIONS");
    await user.type(screen.getByRole("textbox", { name: "Quantité" }), "200");
    await user.click(screen.getByRole("button", { name: "Ajouter l'ordre" }));

    const pending = await screen.findByRole("list", { name: "Ordres en attente" });
    expect(plain(pending.textContent)).toContain("Vente de 200 Panier d'actions");

    await user.click(screen.getByRole("button", { name: "Jouer 5 séances" }));

    expect(await screen.findByText("Séance 5 sur 20")).toBeVisible();
    expect(screen.getByText("Séance 1 : Un marché nerveux")).toBeVisible();
    expect(screen.queryByText(/La semaine noire/)).toBeNull();
    const trades = screen.getByRole("table", { name: "Ordres exécutés pendant la partie" });
    expect(plain(trades.textContent)).toContain("Vente de 200 Panier d'actions");
  });

  it("joue seul en temps compressé, puis se met en pause quand une phase commence (EXT-82)", async () => {
    const user = userEvent.setup();
    await open(RUN_PATH);

    expect(await screen.findByText(/20 séances de bourse jouées en 2 min/)).toBeVisible();
    await user.click(screen.getByRole("radio", { name: /Éclair/ }));
    await user.click(screen.getByRole("button", { name: "Lecture" }));
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent("Lecture en cours.");

    expect(
      await screen.findByText(
        "Pause : nouvelle phase, « Un marché nerveux ». Lisez ce qui s'est passé, puis reprenez.",
        undefined,
        { timeout: 3000 },
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Reprendre" })).toBeVisible();
    const story = screen.getByText("Séance 1 : Un marché nerveux").closest("li");
    expect(story).toHaveTextContent("Pourquoi.");
    expect(story).toHaveTextContent("Panier d'actions");
    expect(
      await screen.findByRole("heading", { name: "Les chandeliers de « Panier d'actions »" }),
    ).toBeVisible();
  });

  it("montre le débriefing à la fin : objectif, phases révélées, leçon", async () => {
    await open(RUN_PATH, {
      [`GET /api/v1/market/scenario-runs/${FAKE_RUN_FINISHED.id}`]: () =>
        jsonResponse(200, FAKE_RUN_FINISHED),
    });

    expect(await screen.findByRole("heading", { level: 2, name: "Débriefing" })).toBeVisible();
    expect(screen.getByText("Objectif tenu")).toBeVisible();
    const phases = screen.getByRole("table", {
      name: "Phases du scénario et mouvement de chaque actif",
    });
    expect(within(phases).getAllByRole("row")).toHaveLength(4);
    expect(within(phases).getByText("La semaine noire")).toBeVisible();
    expect(screen.getByText(/Un krach arrive sans prévenir/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Rejouer ce scénario" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Séance suivante" })).toBeNull();
    // Les tableaux qui défilent sur téléphone se prennent au clavier (axe, EXT-241 V-14)
    for (const name of [
      "Phases du scénario et mouvement de chaque actif",
      "Positions du portefeuille de la partie",
    ]) {
      expect(screen.getByRole("region", { name })).toHaveAttribute("tabindex", "0");
    }
  });

  it("un coup refusé par le moteur est expliqué", async () => {
    const user = userEvent.setup();
    await open(RUN_PATH, {
      [`POST /api/v1/market/scenario-runs/${FAKE_RUN_STARTED.id}/orders`]: () =>
        jsonResponse(422, {
          status: 422,
          code: "INVALID_MOVE",
          detail: "Vente à découvert impossible : on ne vend que ce que l'on détient.",
        }),
    });

    await user.type(await screen.findByRole("textbox", { name: "Quantité" }), "9999");
    await user.click(screen.getByRole("button", { name: "Ajouter l'ordre" }));

    expect(await screen.findByText("Coup refusé")).toBeVisible();
    expect(screen.getByText(/Vente à découvert impossible/)).toBeVisible();
  });
});
