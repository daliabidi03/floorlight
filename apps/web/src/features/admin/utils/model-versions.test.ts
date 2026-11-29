import { describe, expect, it } from "vitest";

import { fakeTrendModel } from "@/test/fake-ai";

import { versionsInOrder } from "./model-versions";

describe("ordre des versions entraînées (EXT-243, A.2 n° 9)", () => {
  it("met les versions actives en tête, puis la plus récente d'abord", () => {
    const old = fakeTrendModel({ id: "a", isActive: false, trainedAt: "2026-11-01T08:00:00Z" });
    const recent = fakeTrendModel({ id: "b", isActive: false, trainedAt: "2026-11-20T08:00:00Z" });
    const active = fakeTrendModel({ id: "c", isActive: true, trainedAt: "2026-10-01T08:00:00Z" });

    expect(versionsInOrder([old, recent, active]).map((model) => model.id)).toEqual([
      "c",
      "b",
      "a",
    ]);
  });
});
