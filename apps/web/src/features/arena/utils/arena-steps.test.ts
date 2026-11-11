import { describe, expect, it } from "vitest";

import { competitionStep } from "./arena-steps";

const ENTRY = { portfolioId: "p1" } as never;

describe("Où l'élève en est dans un concours (EXT-83)", () => {
  it("s'inscrire, puis trader dès l'inscription, puis lire le classement final", () => {
    expect(competitionStep({ status: "RUNNING", isArchived: false, myEntry: null })).toBe(1);
    expect(competitionStep({ status: "UPCOMING", isArchived: false, myEntry: ENTRY })).toBe(2);
    expect(competitionStep({ status: "RUNNING", isArchived: false, myEntry: ENTRY })).toBe(2);
    expect(competitionStep({ status: "FINISHED", isArchived: false, myEntry: null })).toBe(4);
    expect(competitionStep({ status: "RUNNING", isArchived: true, myEntry: ENTRY })).toBe(4);
  });
});
