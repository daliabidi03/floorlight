import { afterEach, describe, expect, it, vi } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse } from "@/test/render";

import { flattenRecord } from "../utils/detailed-export";
import { sourceOf } from "./analysis-records";

const DATASET = {
  name: "freMTPL2",
  url: "https://example.org/fremtpl2",
  licence: "GPL-2",
  retrievedOn: "2026-10-28",
};

describe("Relire une analyse pour l'export détaillé (EXT-79)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("joint au modèle de tarif la fiche du jeu d'assurance sur lequel il apprend", async () => {
    stubPlatform({
      "GET /api/v1/risk-lab/actuarial/pricing-models": () =>
        jsonResponse(200, [
          { id: "m0", name: "Autre" },
          { id: "m1", name: "Tarif GLM", mlflowRunId: "run-7" },
        ]),
      "GET /api/v1/risk-lab/actuarial/dataset": () => jsonResponse(200, DATASET),
    });
    const source = sourceOf({ kind: "actuarial", tab: "pricing", id: "m1" });

    const body = await source.read();

    expect(source.endpoint).toBe(
      "/api/v1/risk-lab/actuarial/pricing-models + /api/v1/risk-lab/actuarial/dataset",
    );
    const sections = Object.fromEntries(
      flattenRecord(body).map((value) => [value.path, value.section]),
    );
    expect(sections).toMatchObject({
      name: "PARAMETERS",
      mlflowRunId: "VERSIONS",
      "dataset.licence": "PROVENANCE",
      "dataset.retrievedOn": "PROVENANCE",
    });
  });

  it("dit qu'une étude disparue n'existe plus, au lieu d'exporter celle d'un autre", async () => {
    stubPlatform({
      "GET /api/v1/risk-lab/actuarial/reserving-studies": () => jsonResponse(200, []),
    });

    await expect(
      sourceOf({ kind: "actuarial", tab: "reserving", id: "r9" }).read(),
    ).rejects.toThrow("Cette étude n'existe plus dans risk-lab.");
  });

  it("garde le résumé quand le service ne garde rien de plus", async () => {
    const source = sourceOf({
      kind: "summary",
      service: "core-api",
      endpoint: "/api/v1/weekly-reports",
      value: { id: "w1" },
    });

    expect(source.completeness).toBe("résumé");
    await expect(source.read()).resolves.toEqual({ id: "w1" });
  });
});
