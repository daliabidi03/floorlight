import { describe, expect, it } from "vitest";

import type { CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { FAKE_TRADER_COMPETITIONS } from "@/test/fake-arena";

import { durationText, primaryActionOf } from "./competition-text";

const [FIRST] = FAKE_TRADER_COMPETITIONS;
if (FIRST === undefined) {
  throw new Error("concours absent");
}
const BASE: CompetitionResponse = FIRST;

describe("liste des concours (EXT-239 § 6.4)", () => {
  it("donne un seul bouton plein : trader son concours en cours, sinon s'inscrire, sinon aucun", () => {
    const running = {
      ...BASE,
      id: "a",
      status: "RUNNING" as const,
      startsAt: "2026-11-02T00:00:00Z",
    };
    const open = {
      ...BASE,
      id: "b",
      status: "UPCOMING" as const,
      myEntry: null,
      isOpenForEntries: true,
      startsAt: "2026-11-01T00:00:00Z",
    };
    expect(primaryActionOf([open, running], true)).toEqual({ kind: "TRADE", competitionId: "a" });
    expect(
      primaryActionOf([open, { ...running, myEntry: null, isOpenForEntries: false }], true),
    ).toEqual({
      kind: "JOIN",
      competitionId: "b",
    });
    // Qui ne peut pas concourir n'a pas de bouton « S'inscrire »
    expect(primaryActionOf([open], false)).toBeNull();
  });

  it("dit la durée en jours entiers, lue sur les dates", () => {
    expect(durationText({ startsAt: "2026-11-04T16:05:00Z", endsAt: "2026-12-04T16:10:00Z" })).toBe(
      "30 jours",
    );
    expect(durationText({ startsAt: "2026-11-03T01:57:00Z", endsAt: "2026-11-03T02:58:00Z" })).toBe(
      "1 jour",
    );
  });
});
