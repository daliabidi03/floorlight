import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { PlayerFollowUpResponse } from "@/shared/lib/api/generated/core-api";
import type {
  LevelSettingsRequest,
  ManagedLevelResponse,
  PlayerLevelsResponse,
} from "@/shared/lib/api/generated/market-engine";
import { fakeAccount, sentJson, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const ALICE = "3f0c2b8e-6a51-4d7e-9b1a-5c2e8d4f7a10";
const PLAYERS: PlayerFollowUpResponse[] = [
  {
    playerId: ALICE,
    displayName: "Alice B.",
    accountType: "CLIENT",
    roles: ["TRADER"],
    status: "ACTIVE",
    isDemo: false,
    lessonsRead: 4,
    levelsPlayed: 2,
    attempts: 3,
    passedLevels: 1,
    totalScore: 155,
    highestPassedLevel: "marche-tranquille",
    highestPassedPosition: 1,
    timeSpentSeconds: 3_900,
    lastActivityAt: "2026-11-09T09:00:00Z",
    progressResetAt: null,
  },
  {
    playerId: "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
    displayName: "Carole A.",
    accountType: "COLLABORATOR",
    roles: ["ANALYST"],
    status: "ACTIVE",
    isDemo: false,
    lessonsRead: 0,
    levelsPlayed: 0,
    attempts: 0,
    passedLevels: 0,
    totalScore: 0,
    highestPassedLevel: null,
    highestPassedPosition: null,
    timeSpentSeconds: 0,
    lastActivityAt: null,
    progressResetAt: null,
  },
];

const FIRST: ManagedLevelResponse = {
  code: "marche-tranquille",
  chapter: 1,
  position: 1,
  title: "Le marché tranquille",
  nature: "FICTIVE",
  natureLabel: "Fictif",
  isEnabled: true,
  maxDrawdown: 0.15,
  capital: null,
  sessionCount: null,
  scenarioCapital: "100000",
  scenarioSessionCount: 20,
  isDurationFixed: false,
  players: 12,
  passes: 9,
  updatedAt: null,
};
const CRISIS: ManagedLevelResponse = {
  ...FIRST,
  code: "dette-2011",
  chapter: 3,
  position: 10,
  title: "La crise de la dette, 2011",
  nature: "REAL",
  natureLabel: "Réel",
  maxDrawdown: 0.12,
  scenarioSessionCount: 30,
  isDurationFixed: true,
  players: 2,
  passes: 0,
};

const ALICE_LEVELS: PlayerLevelsResponse = {
  playerId: ALICE,
  totalScore: 155,
  passedLevels: 1,
  progressResetAt: null,
  levels: [
    {
      code: "marche-tranquille",
      position: 1,
      title: "Le marché tranquille",
      natureLabel: "Fictif",
      isEnabled: true,
      isOpen: true,
      access: null,
      isPassed: true,
      bestScore: 155,
      attempts: 2,
    },
    {
      code: "la-rumeur",
      position: 2,
      title: "La rumeur",
      natureLabel: "Fictif",
      isEnabled: true,
      isOpen: false,
      access: null,
      isPassed: false,
      bestScore: null,
      attempts: 1,
    },
  ],
};

interface Sent {
  settings: LevelSettingsRequest[];
  access: { path: string; body: unknown }[];
  resets: string[];
}

function openScreen() {
  const sent: Sent = { settings: [], access: [], resets: [] };
  stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/game-room/players": () => jsonResponse(200, PLAYERS),
    "GET /api/v1/market/admin/game-room/levels": () => jsonResponse(200, [FIRST, CRISIS]),
    [`GET /api/v1/market/admin/game-room/players/${ALICE}`]: () => jsonResponse(200, ALICE_LEVELS),
    [`PUT /api/v1/market/admin/game-room/players/${ALICE}/levels/la-rumeur/access`]: (
      init,
      url,
    ) => {
      sent.access.push({ path: url.pathname, body: sentJson(init) });
      return jsonResponse(200, ALICE_LEVELS);
    },
    [`POST /api/v1/market/admin/game-room/players/${ALICE}/progress-resets`]: () => {
      sent.resets.push(ALICE);
      return jsonResponse(200, { ...ALICE_LEVELS, totalScore: 0, passedLevels: 0 });
    },
    "PUT /api/v1/market/admin/game-room/levels/marche-tranquille": (init) => {
      sent.settings.push(sentJson(init) as LevelSettingsRequest);
      return jsonResponse(200, FIRST);
    },
  });
  return { sent, rendered: renderAppAt("/admin/players") };
}

describe("Suivi des joueurs (EXT-48, EXT-49)", () => {
  it("liste chaque joueur avec ses leçons, ses niveaux, son score et son temps passé", async () => {
    const user = userEvent.setup();
    openScreen();

    const table = await screen.findByRole("table", { name: "Joueurs" });
    const alice = within(table).getByRole("row", { name: /Alice B\./ });
    expect(alice).toHaveTextContent("155");
    expect(alice).toHaveTextContent("Niveau 1");
    expect(within(table).queryByRole("columnheader", { name: "Temps passé" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Colonnes détaillées" }));
    expect(alice).toHaveTextContent("1 h 05 min");
    expect(screen.getByRole("button", { name: /CSV/ })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Activité de jeu"), "never");
    expect(within(table).queryByRole("row", { name: /Alice B\./ })).not.toBeInTheDocument();
    expect(within(table).getByRole("row", { name: /Carole A\./ })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Activité de jeu"), "all");
    await user.type(screen.getByLabelText("Chercher un joueur"), "ali");
    expect(within(table).queryByRole("row", { name: /Carole A\./ })).not.toBeInTheDocument();
  });

  it("nomme les rôles en français, dans la liste comme dans le filtre", async () => {
    const user = userEvent.setup();
    openScreen();

    const table = await screen.findByRole("table", { name: "Joueurs" });
    const alice = within(table).getByRole("row", { name: /Alice B\./ });
    expect(alice).toHaveTextContent("Apprenant");
    expect(alice).not.toHaveTextContent("TRADER");
    const roleFilter = screen.getByLabelText("Rôle");
    expect(within(roleFilter).getByRole("option", { name: "Analyste" })).toBeInTheDocument();
    expect(within(roleFilter).queryByRole("option", { name: "ANALYST" })).not.toBeInTheDocument();

    await user.selectOptions(roleFilter, "Analyste");
    expect(within(table).queryByRole("row", { name: /Alice B\./ })).not.toBeInTheDocument();
    expect(within(table).getByRole("row", { name: /Carole A\./ })).toBeInTheDocument();
  });

  it("ouvre un niveau pour un joueur et remet sa progression à zéro après confirmation", async () => {
    const user = userEvent.setup();
    const { sent } = openScreen();

    await user.click(await screen.findByRole("button", { name: "Gérer Alice B." }));
    const panel = await screen.findByRole("dialog", { name: "Alice B." });
    await user.selectOptions(
      await within(panel).findByLabelText("Accès au niveau 2 pour ce joueur"),
      "open",
    );
    await waitFor(() => {
      expect(sent.access).toEqual([
        {
          path: `/api/v1/market/admin/game-room/players/${ALICE}/levels/la-rumeur/access`,
          body: { isOpen: true },
        },
      ]);
    });

    await user.click(within(panel).getByRole("button", { name: "Remettre la progression à zéro" }));
    const confirm = await screen.findByRole("dialog", { name: "Remettre sa progression à zéro ?" });
    await user.click(within(confirm).getByRole("button", { name: "Remettre à zéro" }));
    await waitFor(() => {
      expect(sent.resets).toEqual([ALICE]);
    });
  });

  it("règle un niveau dans les bornes du serveur, et laisse sa durée à une crise réelle", async () => {
    const user = userEvent.setup();
    const { sent } = openScreen();

    await user.click(await screen.findByRole("tab", { name: "Niveaux" }));
    const table = await screen.findByRole("table", { name: "Niveaux de la Salle des jeux" });
    await user.click(within(table).getByRole("button", { name: "Régler le niveau 10" }));
    let dialog = await screen.findByRole("dialog", { name: /Régler le niveau 10/ });
    expect(within(dialog).getByLabelText("Durée (séances)")).toBeDisabled();
    expect(within(dialog).getByText(/une crise réelle garde sa durée/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Annuler" }));

    await user.click(within(table).getByRole("button", { name: "Régler le niveau 1" }));
    dialog = await screen.findByRole("dialog", { name: /Régler le niveau 1/ });
    const loss = within(dialog).getByLabelText("Perte autorisée depuis le plus haut (%)");
    await user.clear(loss);
    await user.type(loss, "70");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    expect(await within(dialog).findByText("De 2 à 50 %.")).toBeInTheDocument();
    expect(sent.settings).toEqual([]);

    await user.clear(loss);
    await user.type(loss, "20");
    await user.type(within(dialog).getByLabelText("Capital de départ (USD)"), "50000");
    await user.type(within(dialog).getByLabelText("Durée (séances)"), "10");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(sent.settings).toEqual([
        { isEnabled: true, maxDrawdown: 0.2, capital: "50000", sessionCount: 10 },
      ]);
    });
  });
});
