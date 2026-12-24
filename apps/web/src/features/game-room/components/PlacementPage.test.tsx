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
import { FAKE_ROOM_AFTER_PASS, gameRoomHandlers } from "@/test/fake-game-room";
import {
  FAKE_CORRECTION,
  FAKE_PLACEMENT,
  FAKE_PLACEMENT_TEST,
  FAKE_ROOM_PLACED,
} from "@/test/fake-placement";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const ROOM = "GET /api/v1/market/game-room";
const TEST = "GET /api/v1/market/game-room/placement";
const SUBMIT = "POST /api/v1/market/game-room/placement";

function open(path: string, handlers: Record<string, FakeHandler> = {}) {
  const fetchSpy = stubPlatform({
    ...sessionHandlers(TRADER),
    ...gameRoomHandlers(),
    [TEST]: () => jsonResponse(200, FAKE_PLACEMENT_TEST),
    [SUBMIT]: () => jsonResponse(201, FAKE_CORRECTION),
    ...handlers,
  });
  void renderAppAt(path);
  return fetchSpy;
}

async function answerEverything() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Commencer les 2 questions" }));
  await user.click(screen.getByRole("radio", { name: "Une petite part de l'entreprise" }));
  await user.click(screen.getByRole("button", { name: "Suivante" }));
  await user.click(screen.getByRole("radio", { name: "Je ne sais pas" }));
  await user.click(screen.getByRole("button", { name: "Voir mon niveau" }));
}

describe("Le test de niveau (EXT-249)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envoie les réponses, « Je ne sais pas » compris, puis mène au niveau de départ", async () => {
    const fetchSpy = open("/game-room/placement", {
      [ROOM]: () => jsonResponse(200, FAKE_ROOM_PLACED),
    });

    await answerEverything();

    expect(
      await screen.findByRole("heading", { name: "Commencez au niveau 4 : La bulle de Nuvola" }),
    ).toBeVisible();
    const sent = fetchSpy.mock.calls.find(([, init]) => init?.method === "POST" && sentJson(init));
    expect(sentJson(sent?.[1])).toEqual({
      answers: [
        { questionCode: "une-action", choice: 1 },
        { questionCode: "volatilite", choice: null },
      ],
    });
    expect(screen.getByRole("link", { name: "Jouer le niveau 4" })).toHaveAttribute(
      "href",
      "/game-room?niveau=la-bulle",
    );
    expect(screen.getByRole("heading", { name: "1 bonne réponse sur 2" })).toBeVisible();
  });

  it("n'avance pas sans réponse, et garde les réponses quand on revient", async () => {
    const user = userEvent.setup();
    open("/game-room/placement");

    await user.click(await screen.findByRole("button", { name: "Commencer les 2 questions" }));
    await user.click(screen.getByRole("button", { name: "Suivante" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez une réponse");
    await user.click(screen.getByRole("radio", { name: "Un prêt" }));
    await user.click(screen.getByRole("button", { name: "Suivante" }));
    expect(screen.getByText("Question 2 sur 2")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Précédente" }));
    expect(screen.getByRole("radio", { name: "Un prêt" })).toBeChecked();
  });

  it("dit à un joueur déjà plus loin de continuer où il en est", async () => {
    // Niveau 1 réussi, niveau 2 ouvert : le test ne donne que le premier chapitre
    const placement = {
      ...FAKE_PLACEMENT,
      startChapter: 1,
      startLevelCode: "marche-tranquille",
      startLevelPosition: 1,
      startLevelTitle: "Le marché tranquille",
    };
    open("/game-room/placement", {
      [ROOM]: () => jsonResponse(200, { ...FAKE_ROOM_AFTER_PASS, placement }),
      [SUBMIT]: () => jsonResponse(201, { ...FAKE_CORRECTION, attemptChapter: 1, placement }),
    });

    await answerEverything();

    expect(
      await screen.findByRole("heading", { name: "Continuez au niveau 2 : La rumeur" }),
    ).toBeVisible();
  });

  it("dit quand repasser le test, et explique un envoi refusé", async () => {
    open("/game-room/placement", {
      [TEST]: () =>
        jsonResponse(200, {
          questions: [],
          placement: FAKE_PLACEMENT,
          nextAttemptAt: "2026-12-25T10:00:00Z",
        }),
    });

    expect(await screen.findByText(/Vous pourrez repasser le test/)).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Commencer les/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir les niveaux" })).toHaveAttribute(
      "href",
      "/game-room",
    );
  });

  it("garde les réponses à l'écran quand l'envoi échoue", async () => {
    open("/game-room/placement", {
      [SUBMIT]: () =>
        jsonResponse(422, {
          title: "Règle non respectée",
          status: 422,
          code: "PLACEMENT_ANSWERS",
          detail: "Ces réponses ne sont pas celles de votre test : rechargez la page.",
        }),
    });

    await answerEverything();

    expect(await screen.findByText(/rechargez la page/)).toBeVisible();
    expect(screen.getByRole("radio", { name: "Je ne sais pas" })).toBeChecked();
  });
});

describe("Le test de niveau dans la salle (EXT-249)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("est proposé à un nouveau joueur, qui peut toujours commencer au niveau 1", async () => {
    open("/game-room");

    const invite = await screen.findByRole("region", { name: "Vous connaissez déjà la Bourse ?" });
    expect(within(invite).getByRole("link", { name: "Passer le test de niveau" })).toHaveAttribute(
      "href",
      "/game-room/placement",
    );
    expect(
      screen.getByRole("button", { name: "Commencer le niveau 1 : Le marché tranquille" }),
    ).toBeEnabled();
  });

  it("n'est plus qu'un lien pour qui a déjà joué", async () => {
    open("/game-room", { [ROOM]: () => jsonResponse(200, FAKE_ROOM_AFTER_PASS) });

    expect(await screen.findByRole("link", { name: "Test de niveau" })).toBeVisible();
    expect(screen.queryByRole("region", { name: /connaissez déjà/ })).not.toBeInTheDocument();
  });

  it("ouvre la salle sur le chapitre du départ", async () => {
    open("/game-room", { [ROOM]: () => jsonResponse(200, FAKE_ROOM_PLACED) });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Commencer le niveau 4 : La bulle de Nuvola" }),
      ).toBeVisible();
    });
    expect(
      screen.getByRole("button", { name: "Replier les niveaux du chapitre 2" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Départ au niveau 4, donné par votre test/)).toBeVisible();
  });
});
