import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { KeyDrivers } from "./KeyDrivers";

const EXPLANATIONS = {
  panel: [],
  banks: [
    {
      bankCode: "CONVENTIONAL-A",
      bankName: "Banque conventionnelle A",
      solvencyPoints: -0.8,
      contributions: [{ code: "RATES", label: "Taux d'intérêt", points: -0.8, shareOfFall: 100 }],
      driversAnswer: "",
      channels: [],
      channelsAnswer: "",
    },
  ],
};

describe("Questions clés (XAI) d'un stress test", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sépare les points et la part de la baisse par un vrai séparateur, lu aussi (EXT-242)", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/risk-lab/stress-tests/run-1/explanations": () =>
        jsonResponse(200, EXPLANATIONS),
    });
    renderWithQueryClient(<KeyDrivers runId="run-1" bankCode="CONVENTIONAL-A" />);

    const drivers = await screen.findByRole("list", { name: "Les trois chocs qui pèsent le plus" });
    const rate = within(drivers).getByRole("listitem");
    expect(rate.textContent).not.toMatch(/pts100/);
    expect(rate).toHaveTextContent(/-0,8\spts · 100\s%/);
  });
});
