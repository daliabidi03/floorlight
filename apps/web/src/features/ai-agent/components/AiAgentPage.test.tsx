import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { fakeAgentRun, fakeAgentRunSummary } from "@/test/fake-agent";
import { fakeAiGuide } from "@/test/fake-ai";
import { currentChart } from "@/test/fake-chart";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { candleHandlers, fakeInstrumentDetail } from "@/test/fake-market";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const RUN = fakeAgentRun();

function stubAgent(handlers: Record<string, FakeHandler> = {}) {
  return stubPlatform({
    ...sessionHandlers(TRADER),
    "GET /api/v1/ai/agent-runs": () => jsonResponse(200, [fakeAgentRunSummary(RUN)]),
    "GET /api/v1/ai/agent-runs/run-1": () => jsonResponse(200, RUN),
    ...handlers,
  });
}

describe("Agent de trading (IA-AGT-01 à 04)", () => {
  it("dit que l'exécution est simulée, jamais que les prix historiques le sont (EXT-241, V-12)", async () => {
    stubAgent();
    await renderAppAt("/ai-agent");

    const heading = await screen.findByRole("heading", { level: 1, name: /Agent de trading IA/ });
    const header = heading.closest("header");
    if (header === null) throw new Error("en-tête de la page absent");
    expect(within(header).getByText("Exécution simulée")).toBeInTheDocument();
    expect(within(header).queryByText("Simulé")).not.toBeInTheDocument();
  });

  it("dit quelle IA, où elle tourne, comment elle décide et ses réglages, à la première ouverture (EXT-78)", async () => {
    const guide = vi.fn(() => jsonResponse(200, fakeAiGuide()));
    stubAgent({ "GET /api/v1/ai/guide": guide });
    await renderAppAt("/ai-agent?onglet=configuration");
    const user = userEvent.setup();

    await user.click(await screen.findByText("Comprendre l'agent"));

    expect(await screen.findByText("Où tourne-t-elle ?")).toBeInTheDocument();
    expect(screen.getByText("Dans ai-service, par son worker ai-jobs.")).toBeInTheDocument();
    const chain = screen.getByRole("list", { name: "Une décision de l'agent, étape par étape" });
    expect(within(chain).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("listitem", { name: "Méthode PPO" })).toHaveTextContent(
      "Réseau de 2 couches de 32 neurones, 40 000 pas.",
    );
    expect(guide).toHaveBeenCalledTimes(1);
  });

  it("explique chaque méthode : ce qu'elle apprend, ses forces, ses limites, quand la choisir (EXT-36)", async () => {
    stubAgent();
    await renderAppAt("/ai-agent?onglet=configuration");
    const user = userEvent.setup();

    const ppo = await screen.findByRole("region", { name: "La méthode PPO en bref" });
    // Forces, limites et quand la choisir s'ouvrent dans un volet de la fiche (EXT-233)
    await user.click(
      within(ppo).getByRole("button", { name: "Forces, limites, quand la choisir" }),
    );
    for (const heading of ["Ce qu'elle apprend", "Ses forces", "Ses limites", "Quand la choisir"]) {
      expect(ppo).toHaveTextContent(heading);
    }
    await user.selectOptions(screen.getByLabelText("Méthode d'apprentissage"), "DQN");
    expect(screen.getByRole("region", { name: "La méthode DQN en bref" })).toHaveTextContent(
      "La valeur de chaque action dans chaque situation",
    );
  });

  it("dit avant le lancement qu'un historique est trop court pour l'agent (EXT-33)", async () => {
    stubAgent({
      "GET /api/v1/market/instruments/KO/history-range": () =>
        jsonResponse(200, {
          symbol: "KO",
          firstDay: "2026-01-02",
          lastDay: "2026-11-06",
          sessions: 213,
          isSynthetic: false,
        }),
    });
    await renderAppAt("/ai-agent?onglet=configuration");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "KO n'a que 213 séances d'historique ; il en faut 554 pour entraîner l'agent.",
    );
    expect(screen.getByRole("button", { name: "Entraîner" })).toBeDisabled();
  });

  it("compare l'agent à ses références sur une période qu'il n'a jamais vue", async () => {
    stubAgent();
    await renderAppAt("/ai-agent");

    expect(await screen.findByText(/une période qu'il n'a jamais vue/)).toBeInTheDocument();
    const takeaway = screen.getByText(/^L'agent fait moins bien que l'achat conservé/);
    expect(takeaway).toHaveTextContent("avec une baisse maximale plus faible");
    expect(screen.getByText(/pas un conseil en investissement/)).toHaveAttribute("role", "note");
    // Ce qu'il fait selon le marché : l'onglet des décisions (EXT-243, A.2 n° 7)
    await userEvent.click(screen.getByRole("tab", { name: "Décisions expliquées" }));
    expect(await screen.findByText(/investi 100\s%\sde 1 séance$/)).toBeInTheDocument();
    expect(screen.getByText(/investi 20\s%\sde 120 séances$/)).toBeInTheDocument();
  });

  it("dit la règle de chaque régime comme une règle fixe, et quand l'agent ne l'a pas suivie (EXT-236-R2, § 0.7)", async () => {
    // La réponse réelle du 24/11/2026 : 100 % investi en baisse calme, la règle disait d'alléger
    const contradicted = fakeAgentRun({
      currentRegime: "CALM_FALL",
      currentRegimeLabel: "Baisse calme",
      proposedStrategy: "Alléger et attendre : la tendance baisse sans panique.",
      regimes: [
        {
          regime: "CALM_FALL",
          label: "Baisse calme",
          strategy: "Alléger et attendre : la tendance baisse sans panique.",
          sessions: 50,
          exposure: 1,
        },
        {
          regime: "CALM_RISE",
          label: "Hausse calme",
          strategy: "Rester investi : la tendance monte et le marché est calme.",
          sessions: 120,
          exposure: 0.9,
        },
      ],
    });
    stubAgent({ "GET /api/v1/ai/agent-runs/run-1": () => jsonResponse(200, contradicted) });
    await renderAppAt("/ai-agent?onglet=decisions");

    // Le régime en cours est marqué ; sa phrase est une règle, à côté de ce que l'agent a fait
    expect(await screen.findByText("En cours")).toBeInTheDocument();
    expect(screen.getByText(/investi 100\s%\sde 50 séances$/)).toBeInTheDocument();
    // Par régime : la règle écrite, l'écart signalé seulement là où il existe
    expect(screen.getAllByText(/^Règle prudente : /)).toHaveLength(2);
    expect(screen.getAllByText("Il ne l'a pas suivie.")).toHaveLength(1);
  });

  it("marque ses décisions sur le cours, liste ses entraînements et dit qu'il ne bat pas sa référence (EXT-233)", async () => {
    const candle = (day: string, close: string) => ({
      time: `${day}T00:00:00Z`,
      open: close,
      high: close,
      low: close,
      close,
      volume: 1_000,
      source: "YAHOO",
    });
    stubAgent({
      "GET /api/v1/market/instruments/KO": () => jsonResponse(200, fakeInstrumentDetail()),
      ...candleHandlers("KO", {
        D1: [
          candle("2026-11-02", "70.10"),
          candle("2026-11-03", "70.50"),
          candle("2026-11-04", "70.70"),
          candle("2026-11-05", "70.20"),
        ],
      }),
    });
    await renderAppAt("/ai-agent?onglet=decisions");

    // Au centre : le cours de la période de test, un repère à chaque changement de position
    expect(await screen.findByRole("region", { name: "Cours et décisions" })).toHaveTextContent(
      "2 changements de position",
    );
    await waitFor(() => {
      expect(
        currentChart().series[0]?.markers.map((marker) => [marker.text, marker.shape]),
      ).toEqual([
        ["A", "arrowUp"],
        ["V", "arrowDown"],
      ]);
    });
    // Le verdict en mots, l'aide à la décision, et la navigation : l'onglet des entraînements
    await userEvent.click(screen.getByRole("tab", { name: "Entraînements" }));
    expect(await screen.findByText("Ne bat pas sa référence sur le test")).toBeInTheDocument();
    expect(screen.getByText("Aide à la décision, pas un ordre.")).toBeInTheDocument();
    const runs = screen.getByRole("navigation", { name: "Entraînements de l'agent" });
    expect(within(runs).getByRole("link", { current: "page" })).toHaveAttribute(
      "href",
      "/ai-agent?run=run-1",
    );
    // À droite : rendement et baisse maximale face aux références
    await userEvent.click(await screen.findByText("Rendement et baisse maximale"));
    expect(
      screen.getByRole("list", { name: "Rendement de l'agent et de ses références" }),
    ).toHaveTextContent("Achat conservé");
  });

  it("montre la fiche du modèle et ses limites (EXT-148)", async () => {
    stubAgent();
    await renderAppAt("/ai-agent");

    await userEvent.click(await screen.findByText("Méthode et configuration du modèle"));
    const card = await screen.findByRole("region", { name: "Fiche du modèle" });
    // La récompense et les coûts sont repliés sous « Configuration technique » (EXT-236)
    await userEvent.click(within(card).getByText("Configuration technique"));
    expect(within(card).getByText("Récompense")).toBeVisible();
    expect(within(card).getByText(/λ = 1/)).toBeVisible();
    expect(within(card).getByText("a1b2c3")).toBeVisible();
    await userEvent.click(await screen.findByText("Explicabilité et limites du modèle"));
    expect(screen.getByRole("region", { name: "Ses limites" })).toHaveTextContent(
      "Une seule graine",
    );
    // Le tableau comparatif est inversé (EXT-236) : « Temps investi » est une ligne, plus une colonne
    await userEvent.click(screen.getByText("Toutes les mesures comparées"));
    expect(await screen.findByRole("row", { name: /Temps investi/ })).toBeInTheDocument();
  });

  it("explique SHAP et LIME par leur fiche du glossaire, publication d'origine comprise (AUD-09)", async () => {
    stubAgent();
    await renderAppAt("/ai-agent");
    const user = userEvent.setup();

    await user.click(await screen.findByText("Explicabilité et limites du modèle"));
    const explainability = await screen.findByRole("region", { name: "Explicabilité" });
    await user.click(
      within(explainability).getByRole("button", { name: "C'est quoi : Contribution SHAP ?" }),
    );
    expect(await screen.findByText(/Lundberg et S\.-I\. Lee/)).toBeVisible();
    await user.keyboard("{Escape}");

    await user.click(within(explainability).getByRole("button", { name: "C'est quoi : LIME ?" }));
    expect(await screen.findByText(/Ribeiro, S\. Singh et C\. Guestrin/)).toBeVisible();
  });

  it("ouvre le journal sur les changements de position, le plus récent d'abord", async () => {
    const user = userEvent.setup();
    stubAgent();
    await renderAppAt("/ai-agent?onglet=decisions");

    const journal = await screen.findByRole("table", { name: "Journal des décisions de l'agent" });
    const rows = within(journal).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("05/11/2026");
    expect(rows[1]).toHaveTextContent("03/11/2026");

    await user.click(screen.getByRole("radio", { name: "Toutes les séances" }));

    expect(within(journal).getAllByRole("row").slice(1)).toHaveLength(3);
  });

  it("explique la dernière décision, puis celle que l'on choisit, avec SHAP et LIME", async () => {
    const user = userEvent.setup();
    stubAgent();
    await renderAppAt("/ai-agent?onglet=decisions");

    expect(
      await screen.findByRole("heading", { name: "Pourquoi « Vendre » le 05/11/2026 ?" }),
    ).toBeInTheDocument();
    // LIME est aussi défini dans le panneau « Explicabilité » (EXT-236) : on le lit dans l'explication
    expect(
      within(screen.getByRole("region", { name: "Pourquoi « Vendre » le 05/11/2026 ?" })).getByText(
        /LIME/,
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Expliquer la décision du 03/11/2026" }));

    expect(
      screen.getByRole("heading", { name: "Pourquoi « Acheter » le 03/11/2026 ?" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Le modèle en général" }));

    expect(screen.getByText(/Importance des variables/)).toBeInTheDocument();
  });

  it("dit comment un ancien entraînement était expliqué, sans inventer de valeur de base", async () => {
    const decisions = RUN.decisions.map((decision) => ({ ...decision, baseConfidence: null }));
    stubAgent({
      "GET /api/v1/ai/agent-runs/run-1": () =>
        jsonResponse(200, { ...RUN, decisions, explanationMethod: "Occultation des variables." }),
    });
    await renderAppAt("/ai-agent?onglet=decisions");

    expect(await screen.findByText("Occultation des variables.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /^Pourquoi « / })).not.toBeInTheDocument();
  });

  it("garde l'avis donné sur une décision", async () => {
    const user = userEvent.setup();
    const fetchSpy = stubAgent({
      "PUT /api/v1/ai/agent-runs/run-1/decisions/2026-11-05/review": () =>
        jsonResponse(200, { ...RUN.decisions[2], review: "AGREE" }),
    });
    await renderAppAt("/ai-agent?onglet=decisions");

    await user.click(
      await screen.findByRole("button", { name: "D'accord avec la décision du 05/11/2026" }),
    );

    await waitFor(() => {
      const review = fetchSpy.mock.calls.find(([url]) => url.includes("/review"));
      expect(sentJson(review?.[1])).toEqual({ verdict: "AGREE" });
    });
  });

  it("invite à un premier entraînement quand il n'y en a aucun", async () => {
    stubAgent({ "GET /api/v1/ai/agent-runs": () => jsonResponse(200, []) });
    await renderAppAt("/ai-agent?onglet=entrainements");

    expect(await screen.findByText("Pas encore d'entraînement")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("dit pourquoi un entraînement est refusé", async () => {
    const user = userEvent.setup();
    stubAgent({
      "POST /api/v1/ai/agent-runs": () =>
        jsonResponse(400, {
          title: "Instrument refusé",
          detail: "L'agent ne décide que sur un instrument négociable.",
        }),
    });
    await renderAppAt("/ai-agent?onglet=configuration");

    await user.click(await screen.findByRole("button", { name: "Entraîner" }));

    expect(await screen.findByText("Entraînement refusé")).toBeInTheDocument();
    expect(
      screen.getByText("L'agent ne décide que sur un instrument négociable."),
    ).toBeInTheDocument();
  });

  it("propose de réessayer quand la liste ne répond pas", async () => {
    stubAgent({
      "GET /api/v1/ai/agent-runs": () =>
        jsonResponse(503, { title: "Service indisponible", detail: "ai-service ne répond pas." }),
    });
    await renderAppAt("/ai-agent");

    expect(await screen.findByText("ai-service ne répond pas.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
