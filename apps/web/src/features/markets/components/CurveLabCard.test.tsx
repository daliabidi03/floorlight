import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FakeHandler } from "@/test/fake-api";
import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { CurveLabCard } from "./CurveLabCard";

const ROUTE = "/api/v1/market/instruments/OAT-2036/curve-lab";
const START = {
  settlement: "2026-11-07",
  creditSpreadBps: 75,
  curveDay: "2026-11-06",
  curveCode: "ECB_YIELD_CURVE",
  nelsonSiegel: { level: 0.03, slope: -0.01, curvature: 0.01, decayTime: 2 },
  vasicek: { speed: 0.3, longRun: 0.03, volatility: 0.01, shortRate: 0.02 },
  notice:
    "Un prix de laboratoire est le résultat de vos hypothèses : ni un cours, ni une prévision.",
};
const PRICING = {
  maturities: [1, 10],
  rates: [0.03, 0.04],
  officialRates: [0.02, 0.03],
  cleanPrice: 98.125,
  startPrice: 101.5,
  yieldToMaturity: 0.0345,
};

describe("laboratoire de courbe (EXT-06)", () => {
  it("part de la courbe officielle et dit le prix de vos hypothèses", async () => {
    const price = vi.fn<FakeHandler>(() => jsonResponse(200, PRICING));
    stubPlatform({ [`GET ${ROUTE}`]: () => jsonResponse(200, START), [`POST ${ROUTE}`]: price });

    renderWithQueryClient(<CurveLabCard symbol="OAT-2036" />);

    expect(await screen.findByText("98,125")).toBeVisible();
    expect(screen.getByText("101,500")).toBeVisible();
    expect(screen.getByText(/la courbe officielle du 06\/11\/2026/)).toBeVisible();
    expect(screen.getByText(/ni un cours, ni une prévision/)).toBeVisible();
  });

  it("dit quand une obligation n'a pas de courbe officielle", async () => {
    stubPlatform({
      [`GET ${ROUTE}`]: () => jsonResponse(200, { ...START, curveDay: null, curveCode: null }),
      [`POST ${ROUTE}`]: () => jsonResponse(200, PRICING),
    });

    renderWithQueryClient(<CurveLabCard symbol="OAT-2036" />);

    expect(await screen.findByText(/le laboratoire part de son coupon/)).toBeVisible();
  });
});
