import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  BankResultResponse,
  StressRunResponse,
  StressRunSummaryResponse,
} from "@/shared/lib/api/generated/risk-lab";
import { academyHandlers } from "@/test/fake-academy";
import {
  ANALYST_PERMISSIONS,
  EVERY_PERMISSION,
  fakeAccount,
  type FakeHandler,
  INSTRUCTOR_PERMISSIONS,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { FAKE_INSTRUCTOR_COMPETITIONS } from "@/test/fake-arena";
import { FAKE_ROOM } from "@/test/fake-game-room";
import { marketHandlers } from "@/test/fake-market";
import { FAKE_STRESS_GUIDE } from "@/test/fake-stress-guide";
import { jsonResponse, renderAppAt } from "@/test/render";
import { NO_ANALYSES, SUMMARY_EXTRAS } from "@/test/fake-stress-analyses";

const NO_WIDGETS = { widgets: [], isDefault: true, available: [] };

/** Ce que lit chaque tableau de bord sans être l'objet du test : marchés, widgets. */
function commonHandlers(): Record<string, FakeHandler> {
  return {
    ...marketHandlers(),
    "GET /api/v1/me/dashboard": () => jsonResponse(200, NO_WIDGETS),
    "GET /api/v1/portfolios": () => jsonResponse(200, []),
  };
}

function main() {
  return screen.getByRole("main");
}

function bank(
  code: string,
  name: string,
  solvency: number[],
  worst: BankResultResponse["worstZone"],
) {
  return {
    bankCode: code,
    bankName: name,
    bankType: "CONVENTIONAL",
    origin: "REPORTED",
    indicators: [
      {
        code: "SOLVENCY_RATIO",
        label: "Ratio de solvabilité",
        start: solvency[0] ?? 0,
        values: solvency.slice(1),
        zones: solvency.slice(1).map((value) => (value < 0.1 ? "RED" : "GREEN")),
      },
    ],
    creditLosses: 0,
    marketLosses: 0,
    revenueLosses: 0,
    absorbedByDepositors: 0,
    equityImpact: 0,
    capitalNeed: 0,
    resilienceScore: 50,
    yearsBeforeBreach: null,
    breachYear: solvency.some((value) => value < 0.1) ? 2027 : null,
    worstZone: worst,
  } as BankResultResponse;
}

const RUN_SUMMARY: StressRunSummaryResponse = {
  id: "run-1",
  scenarioCode: "RECESSION",
  scenarioName: "Récession",
  computedAt: "2026-11-15T09:00:00Z",
  horizon: 3,
  baseYear: 2024,
  years: [2025, 2026, 2027],
  ...SUMMARY_EXTRAS,
};

const RUN = {
  ...RUN_SUMMARY,
  ...NO_ANALYSES,
  scenarioDescription: "",
  shocks: [],
  gdpSensitivity: 0,
  unemploymentSensitivity: 0,
  rateSensitivity: 0,
  method: "",
  banks: [
    bank("STB", "Banque du Sud", [0.12, 0.11, 0.08], "RED"),
    bank("BIAT", "Banque du Nord", [0.15, 0.14, 0.13], "GREEN"),
  ],
} as StressRunResponse;

describe("Chaque rôle, son tableau de bord (EXT-125 à EXT-127)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("le formateur : sa classe, ses apprenants en difficulté, ses concours et ses contenus", async () => {
    const instructor = fakeAccount({
      displayName: "Samia Ben Ali",
      roles: ["INSTRUCTOR"],
      permissions: INSTRUCTOR_PERMISSIONS,
    });
    stubPlatform({
      ...commonHandlers(),
      ...sessionHandlers(instructor),
      "GET /api/v1/learners/overview": () =>
        jsonResponse(200, {
          learnerCount: 12,
          activeLearnerCount: 3,
          activeWindowDays: 7,
          strugglingFailedQuizzes: 2,
          courses: [
            {
              level: "BEGINNER",
              title: "Débutant",
              lessonCount: 8,
              startedCount: 4,
              averagePassedShare: 0.5,
            },
            {
              level: "INTERMEDIATE",
              title: "Intermédiaire",
              lessonCount: 6,
              startedCount: 2,
              averagePassedShare: 0.25,
            },
            {
              level: "ADVANCED",
              title: "Avancé",
              lessonCount: 6,
              startedCount: 0,
              averagePassedShare: null,
            },
          ],
          struggling: [
            {
              userId: "u-1",
              displayName: "Brahim",
              failedQuizCount: 3,
              lastActivityAt: "2026-11-14T10:00:00Z",
            },
          ],
        }),
      "GET /api/v1/competitions": () => jsonResponse(200, FAKE_INSTRUCTOR_COMPETITIONS),
      "GET /api/v1/admin/learning-content/lessons": () =>
        jsonResponse(200, {
          lessons: [
            {
              level: "BEGINNER",
              position: 1,
              slug: "la-salle-de-marche",
              title: "Ce qui se passe sur un marché",
              status: "PUBLISHED",
              version: 2,
              activeQuestions: 5,
              activeExercises: 0,
              assetClass: null,
              updatedAt: "2026-11-10T08:00:00Z",
            },
          ],
        }),
    });
    await renderAppAt("/dashboard?vue=detail");

    expect(await screen.findByRole("heading", { level: 1, name: "Bonjour, Samia" })).toBeVisible();
    expect(document.querySelector("[data-role-badge='INSTRUCTOR']")).toHaveTextContent("Formateur");
    const actions = screen.getByRole("navigation", { name: "Actions rapides" });
    expect(
      within(actions)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Créer un concours", "Écrire une leçon", "Voir les apprenants"]);
    expect(within(actions).getByRole("link", { name: "Créer un concours" })).toHaveAttribute(
      "href",
      "/arena?nouveau=concours",
    );
    expect(await within(main()).findByText("3 / 12")).toBeVisible();
    expect(screen.getByText("Personne n'a commencé")).toBeVisible();
    expect(within(main()).getByRole("link", { name: "Brahim" })).toHaveAttribute(
      "href",
      "/academy/learners/u-1",
    );
    expect(screen.getByText(/La classe valide le moins le parcours Intermédiaire/)).toBeVisible();
    expect(
      await within(main()).findByRole("link", { name: "Ce qui se passe sur un marché" }),
    ).toBeVisible();
    // Ni ordre, ni portefeuille, ni stress test
    expect(within(main()).queryByRole("link", { name: /Passer un ordre/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Dernier stress test")).not.toBeInTheDocument();
  });

  it("l'analyste : quatre chiffres, la carte banques × scénarios aux vrais noms, ses dernières simulations (EXT-204)", async () => {
    // La période se compte depuis aujourd'hui : la date est figée, les minuteries restent vraies
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T12:00:00Z"));
    const analyst = fakeAccount({
      displayName: "Yassine",
      roles: ["ANALYST"],
      permissions: ANALYST_PERMISSIONS,
    });
    const summary = {
      ...RUN_SUMMARY,
      testedBanks: [
        {
          code: "TN-SUD",
          name: "Banque du Sud",
          solvencyStart: 0.12,
          solvencyLowest: 0.08,
          worstZone: "RED",
          profileNote: null,
        },
      ],
    };
    stubPlatform({
      ...commonHandlers(),
      ...sessionHandlers(analyst),
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [summary]),
      "GET /api/v1/risk-lab/stress-tests/run-1": () => jsonResponse(200, RUN),
      "GET /api/v1/risk-lab/stress-guide": () => jsonResponse(200, FAKE_STRESS_GUIDE),
      "GET /api/v1/risk-lab/scenarios": () => jsonResponse(200, []),
      "GET /api/v1/risk-lab/supervisory-comparisons": () =>
        jsonResponse(200, { medianEbaDepletion: 2.5, medianOurDepletion: 3.7, banks: [{}, {}] }),
    });
    await renderAppAt("/dashboard?vue=detail");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bonjour, Yassine" }),
    ).toBeVisible();
    expect(document.querySelector("[data-role-badge='ANALYST']")).toHaveTextContent("Analyste");
    const actions = screen.getByRole("navigation", { name: "Actions rapides" });
    expect(
      within(actions)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Lancer un stress test", "Ouvrir l'actuariat"]);
    const figures = screen.getByRole("region", { name: "Le stress testing en quatre chiffres" });
    expect(await within(figures).findByText("1 / 2")).toBeVisible();
    expect(within(figures).getByText("Rouge")).toBeVisible();
    expect(within(figures).getByText("Solvabilité sous 10,0 %")).toBeVisible();
    // La carte : la vraie banque, sa zone et sa solvabilité au plus bas, vers le test
    const map = await screen.findByRole("table", { name: /par scénario/ });
    const row = within(map).getByRole("row", { name: /Banque du Sud/ });
    expect(
      within(row).getByRole("link", { name: /Rouge, solvabilité au plus bas\s*8,0\s%/ }),
    ).toHaveAttribute("href", "/stress-testing/results/run-1");
    expect(screen.getByRole("link", { name: "Récession" })).toBeVisible();
    expect(screen.queryByRole("link", { name: /Créer un concours/ })).not.toBeInTheDocument();
    // Face au superviseur : une liste de définitions faite de paires terme-valeur seulement (axe,
    // « definition-list ») ; le lien vers les banques comparées vit hors de la liste
    const supervisor = (await screen.findByText("Baisse médiane EBA")).closest("dl");
    const groups = Array.from(supervisor?.children ?? []);
    expect(groups.map((group) => Array.from(group.children, (child) => child.tagName))).toEqual([
      ["DT", "DD"],
      ["DT", "DD"],
    ]);
    expect(screen.getByRole("link", { name: "2 banques de l'EBA comparées" })).toBeVisible();
    vi.useRealTimers();
  });

  it("l'analyste sans stress test est invité à en lancer un", async () => {
    stubPlatform({
      ...commonHandlers(),
      ...sessionHandlers(fakeAccount({ roles: ["ANALYST"], permissions: ANALYST_PERMISSIONS })),
      "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, []),
      "GET /api/v1/risk-lab/stress-guide": () => jsonResponse(200, FAKE_STRESS_GUIDE),
      "GET /api/v1/risk-lab/scenarios": () => jsonResponse(200, []),
    });
    await renderAppAt("/dashboard?vue=detail");

    // EXT-204 : la carte vide le dit, et propose de lancer un test
    expect(await screen.findByText("Aucun test sur la période")).toBeVisible();
    expect(screen.getAllByRole("link", { name: "Lancer un stress test" }).length).toBeGreaterThan(
      0,
    );
  });

  it("l'apprenant : l'Académie, la Salle des jeux et son rang dans l'Arène", async () => {
    const trader = fakeAccount({
      displayName: "Amira",
      roles: ["TRADER"],
      permissions: TRADER_PERMISSIONS,
    });
    const running = {
      ...FAKE_INSTRUCTOR_COMPETITIONS[0],
      id: "c-1",
      title: "Coupe d'automne",
      status: "RUNNING",
      isArchived: false,
      myEntry: { portfolioId: "p-1", joinedAt: "2026-11-02T00:00:00Z", finalRank: null },
    };
    stubPlatform({
      ...commonHandlers(),
      ...academyHandlers(),
      ...sessionHandlers(trader),
      "GET /api/v1/market/game-room": () => jsonResponse(200, FAKE_ROOM),
      "GET /api/v1/competitions": () => jsonResponse(200, [running]),
      "GET /api/v1/competitions/c-1/leaderboard": () =>
        jsonResponse(200, {
          competition: running,
          isFinal: false,
          asOf: "2026-11-15T10:00:00Z",
          standings: [
            {
              rank: 1,
              displayName: "Leila",
              isMe: false,
              totalValue: "10500",
              totalReturn: 0.05,
              maxDrawdown: 0.01,
              score: 0.045,
            },
            {
              rank: 2,
              displayName: "Amira",
              isMe: true,
              totalValue: "10300",
              totalReturn: 0.03,
              maxDrawdown: 0.02,
              score: 0.02,
            },
            {
              rank: 3,
              displayName: "Omar",
              isMe: false,
              totalValue: "9900",
              totalReturn: -0.01,
              maxDrawdown: 0.03,
              score: -0.025,
            },
          ],
        }),
    });
    await renderAppAt("/dashboard?vue=detail");

    expect(await screen.findByRole("heading", { level: 1, name: "Bonjour, Amira" })).toBeVisible();
    expect(document.querySelector("[data-role-badge='TRADER']")).toHaveTextContent("Apprenant");
    const journey = screen.getByRole("region", { name: "Où en suis-je ?" });
    expect(await within(journey).findByText("2e sur 3")).toBeVisible();
    expect(within(journey).getByText("Rang dans « Coupe d'automne »")).toBeVisible();
    expect(within(journey).getByRole("link", { name: /Salle des jeux/ })).toHaveAttribute(
      "href",
      "/game-room",
    );
    const actions = screen.getByRole("navigation", { name: "Actions rapides" });
    // Inscrit à « Coupe d'automne » : le bouton mène à son concours et le dit (EXT-241, V-43)
    expect(within(actions).getByRole("link", { name: "Voir mon concours" })).toHaveAttribute(
      "href",
      "/arena/competitions/c-1",
    );
    // « Passer un ordre » est le bouton principal de la barre du haut (EXT-132) : pas répété ici
    expect(
      within(actions).queryByRole("link", { name: "Passer un ordre" }),
    ).not.toBeInTheDocument();
  });

  it("l'administrateur : comptes par rôle, journal d'audit, Dali et l'aperçu des autres rôles", async () => {
    stubPlatform({
      ...commonHandlers(),
      ...sessionHandlers(fakeAccount({ permissions: EVERY_PERMISSION })),
      "GET /api/v1/admin/users/summary": () =>
        jsonResponse(200, {
          activeByRole: { ADMIN: 1, INSTRUCTOR: 2, ANALYST: 3, TRADER: 437 },
          createdRecently: 5,
          windowDays: 7,
        }),
      "GET /api/v1/admin/audit-logs": () =>
        jsonResponse(200, {
          items: [
            {
              id: 9,
              occurredAt: "2026-11-15T10:00:00Z",
              actorId: "a",
              actorDisplayName: "Admin",
              actorRoles: ["ADMIN"],
              action: "ROLES_CHANGED",
              actionLabel: "Rôles modifiés",
              targetType: "USER",
              targetId: "x",
              targetDisplayName: "Amira",
              details: {},
              correlationId: null,
              previousHash: "0".repeat(64),
              hash: "1".repeat(64),
            },
          ],
          page: 0,
          size: 5,
          totalCount: 1,
        }),
      "GET /api/v1/admin/statistics/dali": () =>
        jsonResponse(200, {
          conversationCount: 4,
          exchangeCount: 12,
          userCount: 3,
          isModelEnabled: true,
          models: [
            { name: "llama-3.3-70b-versatile", restingUntil: "2026-11-16T20:00:00Z" },
            { name: "qwen/qwen3-32b", restingUntil: null },
          ],
        }),
    });
    await renderAppAt("/dashboard?vue=detail");

    expect(await screen.findByRole("heading", { level: 1, name: "Bonjour, Admin" })).toBeVisible();
    expect(document.querySelector("[data-role-badge='ADMIN']")).toHaveTextContent("Administrateur");
    expect(await screen.findByText("437")).toBeVisible();
    expect(screen.getByRole("link", { name: "5 nouveaux comptes" })).toHaveAttribute(
      "href",
      "/admin/users",
    );
    expect(await screen.findByText("Rôles modifiés")).toBeVisible();
    expect(await screen.findByText(/^Quota atteint, de retour à/)).toBeVisible();
    expect(screen.getByText("Disponible")).toBeVisible();
    const others = screen.getByRole("navigation", { name: "Tableaux de bord des autres rôles" });
    expect(within(others).getByRole("link", { name: "Formateur" })).toHaveAttribute(
      "href",
      "/admin/role-preview?role=INSTRUCTOR",
    );
  });
});

describe("Aperçu par rôle (EXT-127)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre le menu exact d'un rôle, en lecture seule, et chaque ouverture passe par le serveur", async () => {
    const user = userEvent.setup();
    const opened: string[] = [];
    stubPlatform({
      ...sessionHandlers(fakeAccount({ permissions: EVERY_PERMISSION })),
      "POST /api/v1/admin/role-previews/INSTRUCTOR": () => {
        opened.push("INSTRUCTOR");
        return jsonResponse(200, {
          code: "INSTRUCTOR",
          label: "Formateur",
          description: "",
          permissions: [...INSTRUCTOR_PERMISSIONS].sort(),
        });
      },
      "POST /api/v1/admin/role-previews/ANALYST": () => {
        opened.push("ANALYST");
        return jsonResponse(200, {
          code: "ANALYST",
          label: "Analyste",
          description: "",
          permissions: [...ANALYST_PERMISSIONS].sort(),
        });
      },
      "GET /api/v1/admin/permissions": () =>
        jsonResponse(200, [
          { code: "learner_progress:read", description: "Consulter la progression des apprenants" },
        ]),
    });
    await renderAppAt("/admin/role-preview?role=INSTRUCTOR");

    expect(await screen.findByRole("heading", { level: 1, name: "Aperçu par rôle" })).toBeVisible();
    expect(screen.getByText("Lecture seule")).toBeVisible();
    await user.click(await screen.findByText(/^Son menu ·/));
    await user.click(screen.getByText(/^Ses droits ·/));
    const learn = await screen.findByRole("list", { name: "Menu : Formation" });
    expect(within(learn).getByText("Suivi des apprenants")).toBeVisible();
    expect(within(learn).queryByText("Salle des jeux")).not.toBeInTheDocument();
    expect(screen.getByText("Consulter la progression des apprenants")).toBeVisible();
    // Aucune action : les actions rapides sont nommées, jamais des liens
    const preview = screen.getByRole("tabpanel");
    expect(within(preview).queryByRole("link")).not.toBeInTheDocument();
    expect(
      within(preview)
        .queryAllByRole("button")
        .filter((button) => button.closest("summary") === null),
    ).toHaveLength(0);

    await user.click(screen.getByRole("tab", { name: "Analyste" }));
    const analystMenu = await screen.findByText(/^Son menu ·/);
    if (!analystMenu.closest("details")?.open) await user.click(analystMenu);
    expect(await screen.findByRole("list", { name: "Menu : Risk & Quant Lab" })).toBeVisible();
    await waitFor(() => {
      expect(opened).toEqual(["INSTRUCTOR", "ANALYST"]);
    });
  });

  it("décrit le Command Center zone par zone, ouverte ou fermée selon les droits du rôle (EXT-243)", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ permissions: EVERY_PERMISSION })),
      "POST /api/v1/admin/role-previews/INSTRUCTOR": () =>
        jsonResponse(200, {
          code: "INSTRUCTOR",
          label: "Formateur",
          description: "",
          permissions: [...INSTRUCTOR_PERMISSIONS].sort(),
        }),
      "GET /api/v1/admin/permissions": () => jsonResponse(200, []),
    });
    await renderAppAt("/admin/role-preview?role=INSTRUCTOR");

    const zones = await screen.findByRole("list", { name: "Zones du Command Center" });
    const lines = within(zones)
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    // Le formateur lit les marchés, sans portefeuille à gérer
    expect(INSTRUCTOR_PERMISSIONS).toContain("market:read");
    expect(INSTRUCTOR_PERMISSIONS).not.toContain("portfolio:manage");
    expect(lines).toEqual([
      "Pouls des marchés : régime du marché, grands indices, Horloge des places",
      "Votre position : fermée pour ce rôle",
      "Radar : mouvements, anomalies, ordres proches, actualités, agenda",
      "Votre prochaine étape : leçon, concours et actions ouvertes par ses droits",
      "Espace d'intelligence : dernières analyses IA, backtest, stress test, modèles",
    ]);
    expect(screen.getByText("Sa vue détaillée, bloc par bloc")).toBeVisible();
  });

  it("reste fermé à un autre rôle", async () => {
    stubPlatform({
      ...sessionHandlers(
        fakeAccount({ roles: ["INSTRUCTOR"], permissions: INSTRUCTOR_PERMISSIONS }),
      ),
    });
    await renderAppAt("/admin/role-preview");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Accès non autorisé" }),
    ).toBeVisible();
  });
});
