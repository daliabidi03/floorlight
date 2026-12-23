import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { FAKE_STRESS_GUIDE } from "@/test/fake-stress-guide";
import { FULL_RUN, RECESSION_SCENARIO, SECTOR_BANK, SUPERVISORY } from "@/test/fake-stress-run";
import { jsonResponse, renderAppAt } from "@/test/render";

const ANALYST = fakeAccount({
  roles: ["ANALYST"],
  permissions: ["stress_test:run", "stress_results:read"],
});
const TRADER = fakeAccount({ roles: ["TRADER"], permissions: ["stress_results:read"] });
const SPACES = /\s/g;
const flat = (text: string | null) => (text ?? "").replace(SPACES, " ");

function stubAnalyst(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(ANALYST),
    "GET /api/v1/risk-lab/banks": () => jsonResponse(200, [SECTOR_BANK]),
    "GET /api/v1/risk-lab/scenarios": () => jsonResponse(200, [RECESSION_SCENARIO]),
    "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [FULL_RUN]),
    "GET /api/v1/risk-lab/stress-tests/run-full": () => jsonResponse(200, FULL_RUN),
    "GET /api/v1/risk-lab/stress-guide": () => jsonResponse(200, FAKE_STRESS_GUIDE),
    "GET /api/v1/risk-lab/supervisory-results": () => jsonResponse(200, SUPERVISORY),
    "GET /api/v1/risk-lab/stress-tests/run-full/explanations": () =>
      jsonResponse(404, { title: "absent" }),
    ...handlers,
  });
}

describe("Risk Lab professionnel (EXT-135 à EXT-141)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les chocs du niveau choisi et l'envoie au lancement", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubAnalyst({
      "POST /api/v1/risk-lab/stress-tests": () =>
        jsonResponse(202, { jobId: "job-1", status: "QUEUED", progress: 0 }),
    });
    await renderAppAt("/stress-testing");

    // Après un premier test, la configuration est repliée (EXT-243)
    await user.click(await screen.findByText("Configurer un nouveau stress test"));
    const levels = await screen.findByRole("radiogroup", { name: "Niveau de sévérité" });
    await user.click(within(levels).getByRole("radio", { name: "Sévère" }));
    // Les trajectoires du niveau choisi, année par année (EXT-169), dans la bulle de la case (EXT-216)
    await user.click(screen.getByRole("button", { name: "Chocs année par année" }));
    const trajectories = await screen.findByRole("list", { name: /Récession.*Sévère/ });
    expect(flat(trajectories.textContent)).toContain("-8,0 pt");
    await user.click(screen.getByRole("button", { name: "Lancer le test" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(
        ([url, init]) => url.endsWith("/stress-tests") && init?.method === "POST",
      );
      expect(sentJson(call?.[1])).toMatchObject({ severity: "SEVERE" });
    });
  });

  it("dit ce qu'un superviseur regarde : les trois niveaux, la rupture, les pairs", async () => {
    const user = userEvent.setup();
    stubAnalyst();
    await renderAppAt("/stress-testing");
    // Un onglet des données détaillées (EXT-223)
    await user.click(await screen.findByText("Explorer les données du stress test"));
    await user.click(await screen.findByRole("tab", { name: "Analyses du superviseur" }));

    const card = await screen.findByRole("region", { name: "Ce qu'un superviseur regarde" });
    expect(within(card).getByText("Fragile")).toBeVisible();
    await user.click(within(card).getByRole("tab", { name: "Point de rupture" }));
    expect(within(card).getByText("×0,94")).toBeVisible();
    await user.click(within(card).getByRole("tab", { name: "Pairs" }));
    expect(
      within(card).getByText("Plus forte que 81 % des banques (médiane 3,1 pt)."),
    ).toBeVisible();
    await user.click(within(card).getByRole("tab", { name: "Liquidité" }));
    expect(flat(card.textContent)).toContain("252,8 % → 231,0 %");
    await user.click(within(card).getByRole("tab", { name: "Crédit" }));
    expect(within(card).getByText("1 an sur 40")).toBeVisible();
  });

  it("publie le test avec son titre", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubAnalyst({
      "PUT /api/v1/risk-lab/stress-tests/run-full/publication": () =>
        jsonResponse(200, {
          runId: "run-full",
          title: "Récession",
          note: "",
          publishedAt: "2026-11-17T10:00:00Z",
          scenarioName: "Récession",
          severity: "SEVERE",
          banks: 1,
          fragileBanks: 1,
        }),
    });
    await renderAppAt("/stress-testing");
    // La publication est avec le scénario joué, dans « Résultats complets » (EXT-223)
    await user.click(await screen.findByText("Explorer les données du stress test"));
    await user.click(await screen.findByRole("tab", { name: "Résultats complets" }));

    await user.click(await screen.findByRole("button", { name: "Publier" }));

    await waitFor(() => {
      const call = fetchSpy.mock.calls.find(([url]) => url.endsWith("/publication"));
      expect(sentJson(call?.[1])).toEqual({ title: "Récession", note: "" });
    });
  });

  it("montre les banques internationales avec leur source et un minimum « calculé » ou « publié »", async () => {
    const user = userEvent.setup();
    stubAnalyst();
    await renderAppAt("/stress-testing");

    // La bibliothèque est repliée sous le terminal (EXT-223)
    await user.click(await screen.findByRole("button", { name: "Bibliothèque" }));
    await user.click(screen.getByRole("tab", { name: "Banques" }));
    const card = await screen.findByRole("region", { name: "Banques internationales" });
    expect(within(card).getByText("BNP Paribas S.A.")).toBeVisible();
    expect(within(card).getByText("calculé")).toBeVisible();
    expect(within(card).getByRole("link", { name: /EBA.*2025/ })).toHaveAttribute(
      "href",
      "https://eba.europa.eu/eu-wide-stress-test-2025",
    );
    await user.click(within(card).getByRole("radio", { name: "Réserve fédérale 2026" }));
    expect(within(card).getByText("publié")).toBeVisible();
  });
});

describe("Stress tests publiés, en lecture seule (EXT-138)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubTrader(handlers: Record<string, FakeHandler>) {
    return stubPlatform({
      ...sessionHandlers(TRADER),
      "GET /api/v1/risk-lab/stress-guide": () => jsonResponse(200, FAKE_STRESS_GUIDE),
      "GET /api/v1/risk-lab/supervisory-results": () => jsonResponse(200, SUPERVISORY),
      ...handlers,
    });
  }

  it("liste les tests publiés et en lit un sans réglage ni lancement", async () => {
    const user = userEvent.setup();
    stubTrader({
      "GET /api/v1/risk-lab/published-stress-tests": () =>
        jsonResponse(200, [
          {
            runId: "run-full",
            title: "Récession sévère",
            note: "",
            publishedAt: "2026-11-17T10:00:00Z",
            scenarioName: "Récession",
            severity: "SEVERE",
            banks: 1,
            fragileBanks: 1,
          },
        ]),
      "GET /api/v1/risk-lab/published-stress-tests/run-full": () =>
        jsonResponse(200, {
          title: "Récession sévère",
          note: "",
          publishedAt: "2026-11-17T10:00:00Z",
          run: { ...FULL_RUN, isPublished: true },
        }),
    });
    await renderAppAt("/stress-testing/published");

    expect(await screen.findByText("1 sur 1 sous le minimum")).toBeVisible();
    // Un onglet des données détaillées (EXT-223)
    await user.click(await screen.findByText("Explorer les données du stress test"));
    await user.click(await screen.findByRole("tab", { name: "Analyses du superviseur" }));
    expect(
      await screen.findByRole("region", { name: "Ce qu'un superviseur regarde" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Publier" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lancer le test" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Transparence" })).toBeVisible();
  });

  it("garde la place du test choisi pendant sa lecture, et dit s'il ne se charge pas (EXT-240)", async () => {
    stubTrader({
      "GET /api/v1/risk-lab/published-stress-tests": () =>
        jsonResponse(200, [
          {
            runId: "run-seul",
            title: "Hausse des taux — BIAT",
            note: "",
            publishedAt: "2026-11-25T00:04:00Z",
            scenarioName: "Hausse des taux",
            severity: "SEVERE",
            banks: 1,
            fragileBanks: 0,
          },
        ]),
      "GET /api/v1/risk-lab/published-stress-tests/run-seul": () =>
        jsonResponse(503, {
          status: 503,
          code: "UNAVAILABLE",
          detail: "Le test publié ne répond pas.",
        }),
    });
    await renderAppAt("/stress-testing/published");

    // Une seule banque : le singulier, plus « 1 banques, toutes résistent »
    expect(await screen.findByText("1 banque, elle résiste")).toBeVisible();
    expect(await screen.findByText("Le test publié ne répond pas.")).toBeVisible();
    expect(screen.queryByLabelText("Chargement du stress test publié")).not.toBeInTheDocument();
  });

  it("dit quand rien n'est publié", async () => {
    stubTrader({ "GET /api/v1/risk-lab/published-stress-tests": () => jsonResponse(200, []) });
    await renderAppAt("/stress-testing/published");

    const emptyState = await screen.findByText("Aucun stress test publié pour l'instant");
    expect(emptyState).toBeVisible();
    expect(emptyState.closest("[data-primary]")).toBeVisible();
  });

  it("dit quand la liste ne se charge pas, et propose de réessayer", async () => {
    stubTrader({
      "GET /api/v1/risk-lab/published-stress-tests": () =>
        jsonResponse(503, { title: "Indisponible", detail: "Le risk-lab ne répond pas." }),
    });
    await renderAppAt("/stress-testing/published");

    expect(await screen.findByText("Le risk-lab ne répond pas.")).toBeVisible();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeEnabled();
  });
});
