import { screen, within } from "@testing-library/react";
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
      await screen.findByRole("heading", { level: 2, name: "Verdict du stress test" }),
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
    expect(screen.queryByRole("region", { name: FULL_RUN.scenarioName })).not.toBeInTheDocument();
    answerGuide(jsonResponse(200, FAKE_STRESS_GUIDE));

    expect(await screen.findByRole("region", { name: FULL_RUN.scenarioName })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Verdict du stress test" })).toBeInTheDocument();
  });

  it("montre le test même si le guide des indicateurs ne répond pas", async () => {
    stubAnalyst(() =>
      jsonResponse(503, { title: "Indisponible", detail: "risk-lab indisponible" }),
    );
    await renderAppAt(RESULTS_PATH);

    expect(await screen.findByRole("region", { name: FULL_RUN.scenarioName })).toBeInTheDocument();
  });
  it("donne deux chiffres clairs : banques fragiles et banques à surveiller (EXT-181)", async () => {
    stubAnalyst(() => jsonResponse(200, FAKE_STRESS_GUIDE));
    await renderAppAt(RESULTS_PATH);

    const figures = await screen.findByRole("region", { name: "Le test en chiffres" });
    expect(within(figures).getByText("Fragiles")).toBeInTheDocument();
    expect(within(figures).getByText("À surveiller")).toBeInTheDocument();
    expect(within(figures).queryByText("Dans le rouge")).not.toBeInTheDocument();
  });
});
