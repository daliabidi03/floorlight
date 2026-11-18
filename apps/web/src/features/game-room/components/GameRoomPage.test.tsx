import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
  sentJson,
} from "@/test/fake-api";
import {
  FAKE_GAME_PASSED,
  FAKE_ROOM,
  FAKE_ROOM_AFTER_PASS,
  gameRoomHandlers,
} from "@/test/fake-game-room";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });

function open(handlers: Record<string, FakeHandler> = {}) {
  const fetchSpy = stubPlatform({ ...sessionHandlers(TRADER), ...gameRoomHandlers(), ...handlers });
  return { fetchSpy, rendered: renderAppAt("/game-room") };
}

/** Attente d'un écran chargé à la demande (même convention que DashboardPage.test.tsx). */
const LAZY_SCREEN_WAIT = { timeout: 5000 };

describe("La Salle des jeux (EXT-37, EXT-38, EXT-40)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre cinq chapitres de niveaux, chacun avec sa nature et sa perte autorisée", async () => {
    open();

    expect(await screen.findByRole("heading", { level: 1, name: "Salle des jeux" })).toBeVisible();
    await screen.findByRole("region", { name: "Chapitre 1 : Premiers réflexes" });
    // Les titres de la page seulement : ceux des groupes de la barre latérale sont hors de <main>
    const chapters = within(screen.getByRole("main")).getAllByRole("heading", { level: 2 });
    expect(chapters.map((heading) => heading.textContent)).toEqual(
      FAKE_ROOM.chapters.map((chapter) => `Chapitre ${String(chapter.number)} : ${chapter.title}`),
    );
    const first = screen.getByRole("region", { name: "Chapitre 1 : Premiers réflexes" });
    expect(within(first).getAllByRole("listitem")).toHaveLength(3);
    const firstLevel = within(first)
      .getByRole("heading", { name: "Niveau 1 : Le marché tranquille" })
      .closest("li") as HTMLElement;
    // Un monde inventé porte l'étiquette « Fictif » ; une crise réelle « Historique réel »
    expect(within(firstLevel).getByText("Fictif")).toBeVisible();
    expect(within(firstLevel).getByText("15 %")).toBeVisible();
    const recent = screen.getByRole("region", { name: "Chapitre 3 : Les crises récentes" });
    expect(within(recent).getAllByText("Historique réel").length).toBeGreaterThan(0);
    expect(within(recent).getAllByText("Simulé").length).toBeGreaterThan(0);
    // Une crise réelle mène aux places où se cotent ses instruments (EXT-26)
    const debt = within(recent)
      .getByRole("heading", { name: "Niveau 10 : La crise de la dette de 2011" })
      .closest("li") as HTMLElement;
    expect(within(debt).getByRole("link", { name: /^Frankfurt/ })).toHaveAttribute(
      "href",
      "/markets/places/XETR",
    );
  });

  it("n'ouvre que le premier niveau à un nouveau joueur", async () => {
    open();

    expect(
      await screen.findByRole("button", { name: "Jouer le niveau 1 : Le marché tranquille" }),
    ).toBeEnabled();
    expect(screen.getAllByRole("button", { name: /^Jouer le niveau/ })).toHaveLength(1);
    // Un niveau fermé le dit, et pourquoi, aux lecteurs d'écran aussi
    expect(screen.getAllByText("Fermé")).toHaveLength(FAKE_ROOM.levelCount - 1);
    expect(screen.getAllByText(": s'ouvre quand le niveau précédent est réussi.")).toHaveLength(
      FAKE_ROOM.levelCount - 1,
    );
    expect(screen.getByText("0 sur 20")).toBeVisible();
  });

  it("montre un niveau réussi, son meilleur score, et ouvre le suivant", async () => {
    open({ "GET /api/v1/market/game-room": () => jsonResponse(200, FAKE_ROOM_AFTER_PASS) });

    const replay = await screen.findByRole("button", {
      name: "Rejouer le niveau 1 : Le marché tranquille",
    });
    const passed = replay.closest("li") as HTMLElement;
    expect(within(passed).getByText("Réussi")).toBeVisible();
    expect(within(passed).getByText(String(FAKE_GAME_PASSED.score))).toBeVisible();
    expect(screen.getByRole("button", { name: "Jouer le niveau 2 : La rumeur" })).toBeEnabled();
    expect(screen.getByText("1 sur 20")).toBeVisible();
  });

  it("joue le premier niveau et mène à sa partie", async () => {
    const user = userEvent.setup();
    const { fetchSpy } = open();

    await user.click(
      await screen.findByRole("button", { name: "Jouer le niveau 1 : Le marché tranquille" }),
    );
    // Le briefing d'abord (EXT-152), puis la durée choisie (EXT-153)
    const briefing = await screen.findByRole("dialog", { name: "Briefing : Le marché tranquille" });
    expect(within(briefing).getByText(/Un marché calme/)).toBeVisible();
    expect(within(briefing).getByText(/15\s%\sdepuis le plus haut/)).toBeVisible();
    expect(within(briefing).getByText("Les actifs : Action A, Obligation B.")).toBeVisible();
    await user.click(within(briefing).getByRole("radio", { name: "30 min" }));
    expect(within(briefing).getByText(/40 séances, une toutes les 45 s/)).toBeVisible();
    await user.click(within(briefing).getByRole("button", { name: "Commencer la partie" }));

    // L'écran de la partie est chargé à la demande : sous forte charge, son fichier arrive après la
    // seconde d'attente par défaut (échecs du 12/11/2026 à une charge de 21, puis pendant task test)
    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Le marché tranquille" },
        LAZY_SCREEN_WAIT,
      ),
    ).toBeVisible();
    const call = fetchSpy.mock.calls.find(([url]) =>
      url.endsWith("/levels/marche-tranquille/runs"),
    );
    expect(call?.[1]).toMatchObject({ method: "POST" });
    expect(sentJson(call?.[1])).toEqual({ durationMinutes: 30 });
  });

  it("dit pourquoi la salle ne s'affiche pas, et permet de réessayer", async () => {
    open({
      "GET /api/v1/market/game-room": () =>
        jsonResponse(503, {
          title: "Service indisponible",
          status: 503,
          detail: "Le moteur de marché ne répond pas.",
        }),
    });

    expect(await screen.findByText("Le moteur de marché ne répond pas.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeVisible();
  });

  it("dit à l'administrateur qu'il teste hors classement, et pourquoi un niveau désactivé est fermé", async () => {
    const [chapter, ...others] = FAKE_ROOM.chapters;
    if (chapter === undefined) {
      throw new Error("La salle des jeux de test a des chapitres");
    }
    const [opened, disabled, ...rest] = chapter.levels;
    if (opened === undefined || disabled === undefined) {
      throw new Error("Le premier chapitre a deux niveaux au moins");
    }
    const room = {
      ...FAKE_ROOM,
      isTester: true,
      chapters: [
        { ...chapter, levels: [opened, { ...disabled, isOpen: false, isEnabled: false }, ...rest] },
        ...others,
      ],
    };
    open({ "GET /api/v1/market/game-room": () => jsonResponse(200, room) });

    expect(await screen.findByText("Mode test de l'administration")).toBeVisible();
    expect(screen.getByText(/ne comptent jamais dans le classement/)).toBeVisible();
    expect(screen.getByText("Fermé pour l'instant par l'administration")).toBeVisible();
  });
});
