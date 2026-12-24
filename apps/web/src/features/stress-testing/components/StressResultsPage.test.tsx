import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, type FakeHandler, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { FAKE_STRESS_GUIDE } from "@/test/fake-stress-guide";
import { FULL_RUN, SECTOR_BANK } from "@/test/fake-stress-run";
import { jsonResponse, renderAppAt } from "@/test/render";

const ANALYST = fakeAccount({
  roles: ["ANALYST"],
  permissions: ["stress_test:run", "stress_results:read"],
});
const RESULTS_PATH = "/stress-testing/results/run-full";
// Laisser aux réponses en attente le temps d'arriver, si elles devaient arriver
const SETTLE_MS = 50;

function stubAnalyst(guide: FakeHandler) {
  stubPlatform({
    ...sessionHandlers(ANALYST),
    "GET /api/v1/risk-lab/banks": () => jsonResponse(200, [SECTOR_BANK]),
    "GET /api/v1/risk-lab/stress-tests": () => jsonResponse(200, [FULL_RUN]),
    "GET /api/v1/risk-lab/stress-tests/run-full": () => jsonResponse(200, FULL_RUN),
    "GET /api/v1/risk-lab/stress-tests/run-full/explanations": () =>
      jsonResponse(404, { title: "absent" }),
    "GET /api/v1/risk-lab/stress-guide": guide,
  });
}

describe("page des résultats d'un stress test (EXT-176)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ne descend jamais de deux niveaux de titre d'un coup", async () => {
    stubAnalyst(() => jsonResponse(200, FAKE_STRESS_GUIDE));
    await renderAppAt(RESULTS_PATH);

    // 19/11/2026, Lighthouse : les banques du verdict (h3) suivaient le h1 sans h2
    expect(
      await screen.findByRole("heading", { level: 2, name: "La banque résiste-t-elle ?" }),
    ).toBeInTheDocument();
    const levels = screen
      .getAllByRole("heading")
      .map((heading) => Number(heading.tagName.slice(1)));
    const jumps = levels.slice(1).filter((level, index) => level > (levels[index] ?? level) + 1);
    expect(jumps).toEqual([]);
  });

  it("attend le guide des indicateurs avant de montrer le test, sans rien pousser ensuite", async () => {
    let answerGuide: (response: Response) => void = () => undefined;
    stubAnalyst(
      () =>
        new Promise<Response>((resolve) => {
          answerGuide = resolve;
        }),
    );
    await renderAppAt(RESULTS_PATH);
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

    // 19/11/2026, Lighthouse : le verdict passait d'un squelette de 160 px à sa vraie hauteur
    // et poussait tout le scénario vers le bas (décalage de mise en page 0,23 sur téléphone)
    // EXT-223 : le test se lit d'abord à son titre, puis à son verdict ; le scénario joué est
    // rangé dans l'onglet « Résultats complets »
    expect(
      screen.queryByRole("heading", { level: 1, name: FULL_RUN.scenarioName }),
    ).not.toBeInTheDocument();
    answerGuide(jsonResponse(200, FAKE_STRESS_GUIDE));

    expect(
      await screen.findByRole("heading", { level: 1, name: FULL_RUN.scenarioName }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "La banque résiste-t-elle ?" })).toBeInTheDocument();
  });

  it("montre le test même si le guide des indicateurs ne répond pas", async () => {
    stubAnalyst(() =>
      jsonResponse(503, { title: "Indisponible", detail: "risk-lab indisponible" }),
    );
    await renderAppAt(RESULTS_PATH);

    // Le test reste lisible : son titre et l'évolution de ses indicateurs ; seul le verdict attend
    expect(
      await screen.findByRole("heading", { level: 1, name: FULL_RUN.scenarioName }),
    ).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Solidité année par année" })).toBeInTheDocument();
  });
  it("donne deux chiffres clairs : banques fragiles et banques à surveiller (EXT-181)", async () => {
    stubAnalyst(() => jsonResponse(200, FAKE_STRESS_GUIDE));
    await renderAppAt(RESULTS_PATH);

    const figures = await screen.findByRole("region", { name: "Le test en chiffres" });
    expect(within(figures).getByText("Fragiles")).toBeInTheDocument();
    expect(within(figures).getByText("À surveiller")).toBeInTheDocument();
    expect(within(figures).queryByText("Dans le rouge")).not.toBeInTheDocument();
  });

  it("relance le test avec ses banques, ses scénarios et sa sévérité (EXT-223)", async () => {
    stubAnalyst(() => jsonResponse(200, FAKE_STRESS_GUIDE));
    await renderAppAt(RESULTS_PATH);

    expect(
      await screen.findByRole("link", { name: "Relancer avec ces paramètres" }),
    ).toHaveAttribute(
      "href",
      "/stress-testing?banques=CONVENTIONAL-SECTOR&scenarios=RECESSION&severite=SEVERE",
    );
    expect(screen.getByRole("navigation", { name: "Fil d'Ariane" })).toHaveTextContent(
      /Accueil.*Risques.*Stress testing.*Résultats/,
    );
  });

  it("verdict, score et marge disent la même chose ; les canaux de pertes font 100 % (EXT-218, EXT-220)", async () => {
    const user = userEvent.setup();
    stubAnalyst(() => jsonResponse(200, FAKE_STRESS_GUIDE));
    await renderAppAt(RESULTS_PATH);

    // FULL_RUN : 14,5 % → 9,8 % au plus bas, minimum 10 % : « Fragile », score 0, marge −0,2 point
    const verdict = await screen.findByRole("region", { name: "La banque résiste-t-elle ?" });
    expect(within(verdict).getByText("Fragile")).toBeVisible();
    expect(verdict).toHaveTextContent(/Résilience\s*0 \/ 100/);
    expect(verdict).toHaveTextContent(/marge -0,2\spts/);
    // La phrase qui relie le verdict au score (EXT-242), derrière le ⓘ de la pastille (EXT-250)
    await user.click(within(verdict).getByRole("button", { name: /Score de résilience/ }));
    expect(
      await screen.findByText(/Au plus bas, la banque n'a plus de marge au-dessus du minimum\./),
    ).toBeVisible();
    await user.keyboard("{Escape}");
    expect(verdict).toHaveTextContent("Sous le minimum réglementaire de solvabilité");
    // Pertes : 900 + 120 + 40 = 1 060 MDT, la baisse des fonds propres ; parts 84,9 + 11,3 + 3,8 = 100
    await userEvent.click(await screen.findByText("Comparer les banques et expliquer les pertes"));
    const losses = screen.getByRole("region", { name: "Pertes par canal" });
    const legend = within(losses).getByRole("list", { name: "Légende" });
    expect(
      within(legend)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      expect.stringMatching(/^Crédit900\sMDT84,9\s%$/),
      expect.stringMatching(/^Marché120\sMDT11,3\s%$/),
      expect.stringMatching(/^Autres revenus40\sMDT3,8\s%$/),
    ]);
    expect(losses).toHaveTextContent(/1\s060\sMDT/);
    expect(verdict).toHaveTextContent(/Pertes cumulées1\s060\sMDT/);
    // Un groupe publié par la BCT est nommé « Groupe », jamais comme une banque seule (EXT-221)
    const comparison = screen.getByRole("region", { name: "Comparaison des banques" });
    expect(comparison).toHaveTextContent("Groupe conv. (19)");
    expect(comparison).toHaveTextContent("Groupe : agrégat publié par la BCT.");
    // La légende de l'évolution masque une courbe, jamais la dernière
    const evolution = screen.getByRole("region", { name: "Solidité année par année" });
    const solvency = within(evolution).getByRole("button", { name: "Solvabilité" });
    const liquidity = within(evolution).getByRole("button", { name: "Liquidité" });
    await user.click(liquidity);
    expect(liquidity).toHaveAttribute("aria-pressed", "false");
    expect(solvency).toBeDisabled();
  });
});
