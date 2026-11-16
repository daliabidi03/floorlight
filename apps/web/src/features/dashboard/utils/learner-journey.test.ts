import { describe, expect, it } from "vitest";

import type {
  CompetitionResponse,
  CourseProgressResponse,
  LeaderboardResponse,
} from "@/shared/lib/api/generated/core-api";

import {
  joinableCompetitionOf,
  myCompetitionOf,
  myRankOf,
  validatedLessons,
} from "./learner-journey";

function competition(
  id: string,
  status: CompetitionResponse["status"],
  isEntered: boolean,
): CompetitionResponse {
  return {
    id,
    title: id,
    description: "",
    rules: "",
    startsAt: "2026-11-01T00:00:00Z",
    endsAt: "2026-12-01T00:00:00Z",
    initialCapital: "10000",
    referenceCurrency: "USD",
    status,
    participantCount: 3,
    isArchived: false,
    myEntry: isEntered
      ? { portfolioId: "p", joinedAt: "2026-11-02T00:00:00Z", finalRank: null }
      : null,
  } as CompetitionResponse;
}

describe("la rangée de l'apprenant (EXT-125)", () => {
  it("compte les leçons validées des trois parcours", () => {
    const progress = [
      { lessonCount: 8, passedCount: 3 },
      { lessonCount: 6, passedCount: 0 },
      { lessonCount: 6, passedCount: 1 },
    ] as CourseProgressResponse[];

    expect(validatedLessons(progress)).toEqual({ passed: 4, total: 20 });
  });

  it("retient le concours en cours où il est inscrit, puis celui à venir", () => {
    const list = [
      competition("fini", "FINISHED", true),
      competition("a-venir", "UPCOMING", true),
      competition("en-cours", "RUNNING", true),
    ];

    expect(myCompetitionOf(list)?.id).toBe("en-cours");
    expect(myCompetitionOf(list.slice(0, 2))?.id).toBe("a-venir");
    expect(myCompetitionOf([competition("fini", "FINISHED", true)])).toBeNull();
  });

  it("propose un concours ouvert où il n'est pas inscrit", () => {
    const list = [competition("inscrit", "RUNNING", true), competition("libre", "UPCOMING", false)];

    expect(joinableCompetitionOf(list)?.id).toBe("libre");
    expect(joinableCompetitionOf([competition("fini", "FINISHED", false)])).toBeNull();
  });

  it("lit son rang dans le classement", () => {
    const board = {
      standings: [
        { rank: 1, isMe: false },
        { rank: 2, isMe: true },
        { rank: 3, isMe: false },
      ],
    } as LeaderboardResponse;

    expect(myRankOf(board)).toEqual({ rank: 2, count: 3 });
    expect(myRankOf({ standings: [] } as unknown as LeaderboardResponse)).toBeNull();
  });
});
