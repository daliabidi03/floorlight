import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  ArenaStatisticsResponse,
  ChallengeAdoptionResponse,
  StatisticsResponse,
} from "@/shared/lib/api/generated/core-api";
import { type FakeHandler, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const OVERVIEW: StatisticsResponse = {
  firstDay: "2026-10-05",
  lastDay: "2026-11-03",
  population: "ALL",
  activeClients: { today: 0, last7Days: 0, last30Days: 0 },
  days: [],
  volumes: [],
  tradedByCurrency: [],
  topInstruments: [],
  riskAlerts: [],
  moduleUsage: [],
  performance: [],
  closedUntil: "2026-11-03T00:00:00Z",
  computedAt: "2026-11-03T12:00:00Z",
};

function challenge(code: string, title: string, accounts: number): ChallengeAdoptionResponse {
  return { code, title, badgeName: `Badge ${title}`, accounts, achievedInPeriod: accounts };
}

const ARENA: ArenaStatisticsResponse = {
  firstDay: "2026-10-05",
  lastDay: "2026-11-03",
  population: "ALL",
  runningCompetitions: 1,
  upcomingCompetitions: 0,
  finishedCompetitions: 1,
  entries: 7,
  badgesAwarded: 15,
  competitions: [
    {
      id: "c-running",
      title: "Concours de novembre",
      status: "RUNNING",
      startsAt: "2026-11-01T08:00:00Z",
      endsAt: "2026-11-15T17:00:00Z",
      participants: 5,
      tradingParticipants: 3,
      bestScore: null,
      medianScore: null,
    },
    {
      id: "c-finished",
      title: "Concours d'octobre",
      status: "FINISHED",
      startsAt: "2026-10-10T08:00:00Z",
      endsAt: "2026-10-24T17:00:00Z",
      participants: 2,
      tradingParticipants: 2,
      bestScore: 0.012,
      medianScore: -0.005,
    },
    {
      id: "c-archived",
      title: "Concours annulé",
      status: "ARCHIVED",
      startsAt: "2026-10-20T08:00:00Z",
      endsAt: "2026-10-21T17:00:00Z",
      participants: 0,
      tradingParticipants: 0,
      bestScore: null,
      medianScore: null,
    },
  ],
  challenges: [
    challenge("FIRST_TRADE", "Premier ordre", 12),
    challenge("COMPETITOR", "Dans l'arène", 3),
    challenge("PODIUM", "Sur le podium", 0),
  ],
  computedAt: "2026-11-03T12:00:00Z",
};

function platform(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(fakeAccount()),
    "GET /api/v1/admin/statistics": () => jsonResponse(200, OVERVIEW),
    "GET /api/v1/admin/statistics/arena": () => jsonResponse(200, ARENA),
    ...handlers,
  });
}

async function openArenaTab() {
  await renderAppAt("/admin/statistics");
  await userEvent.click(await screen.findByRole("tab", { name: "Arène" }));
}

describe("Statistiques : l'Arène (ADM-11, ADR-026 D8)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les concours, leurs inscrits et leurs scores finals, puis les défis réussis", async () => {
    platform();
    await openArenaTab();

    expect(await screen.findByText("Inscriptions sur 30 jours")).toBeInTheDocument();
    // La carte : son libellé, puis sa valeur
    expect(
      screen.getByText("Badges gagnés sur 30 jours").closest("div.rounded-card"),
    ).toHaveTextContent("Badges gagnés sur 30 jours15");
    const table = screen.getByRole("table", { name: "Concours de l'Arène" });
    const running = within(table).getByRole("link", { name: "Concours de novembre" });
    expect(running).toHaveAttribute("href", "/arena/competitions/c-running");
    const runningRow = running.closest("tr");
    expect(runningRow).toHaveTextContent("En cours");
    expect(runningRow).toHaveTextContent("3 sur 5");
    // Tant que le classement n'est pas figé, pas de score final
    expect(runningRow).toHaveTextContent("figé à la fin");
    const finishedRow = within(table).getByText("Concours d'octobre").closest("tr");
    expect(finishedRow).toHaveTextContent("Terminé");
    expect(finishedRow).toHaveTextContent("+1,20 pts");
    expect(finishedRow).toHaveTextContent("-0,50 pts");
    // Archivé sans inscrit : aucun score ne viendra
    const archivedRow = within(table).getByText("Concours annulé").closest("tr");
    expect(archivedRow).toHaveTextContent("Archivé");
    expect(archivedRow).not.toHaveTextContent("figé à la fin");
    expect(
      screen.getByText(
        "Le défi le plus réussi : « Premier ordre », par 12 comptes. Personne n'a encore réussi « Sur le podium ».",
      ),
    ).toBeInTheDocument();
  });

  it("compte à part les clients de démonstration, choisis côté serveur", async () => {
    const fetchSpy = platform();
    await openArenaTab();
    await screen.findByRole("table", { name: "Concours de l'Arène" });

    await userEvent.selectOptions(screen.getByLabelText("Clients comptés"), "DEMO");

    await waitFor(() => {
      expect(
        fetchSpy.mock.calls.some(
          ([input]) => input.includes("/statistics/arena") && input.includes("population=DEMO"),
        ),
      ).toBe(true);
    });
  });

  it("dit qu'il n'y a ni concours ni défi réussi", async () => {
    platform({
      "GET /api/v1/admin/statistics/arena": () =>
        jsonResponse(200, {
          ...ARENA,
          runningCompetitions: 0,
          finishedCompetitions: 0,
          entries: 0,
          badgesAwarded: 0,
          competitions: [],
          challenges: ARENA.challenges.map((row) => ({ ...row, accounts: 0, achievedInPeriod: 0 })),
        }),
    });
    await openArenaTab();

    expect(await screen.findByText("Aucun concours sur la période")).toBeInTheDocument();
    expect(screen.getByText("Aucun défi réussi pour l'instant.")).toBeInTheDocument();
  });

  it("dit l'erreur avec sa référence et propose de réessayer", async () => {
    platform({
      "GET /api/v1/admin/statistics/arena": () =>
        jsonResponse(503, {
          status: 503,
          code: "SERVICE_UNAVAILABLE",
          detail: "Les statistiques de l'Arène sont indisponibles.",
          correlationId: "c0ffee00-0000-0000-0000-000000000002",
        }),
    });
    await openArenaTab();

    expect(
      await screen.findByText("Les statistiques de l'Arène sont indisponibles."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
