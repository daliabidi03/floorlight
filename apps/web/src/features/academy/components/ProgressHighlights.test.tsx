import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type {
  ChallengesResponse,
  LearningProgressResponse,
} from "@/shared/lib/api/generated/core-api";

import { ProgressHighlights } from "./ProgressHighlights";

function progressOf(courses: { passedCount: number; lessonCount: number }[], skills: string[]) {
  return { courses, skills } as unknown as LearningProgressResponse;
}

describe("ma progression en chiffres (EXT-114)", () => {
  it("additionne les leçons validées de tous les parcours, puis compte compétences et badges", () => {
    // 2 + 0 + 1 = 3 leçons validées sur 8 + 7 + 7 = 22, calculé à la main
    const progress = progressOf(
      [
        { passedCount: 2, lessonCount: 8 },
        { passedCount: 0, lessonCount: 7 },
        { passedCount: 1, lessonCount: 7 },
      ],
      ["Expliquer une action", "Lire une bougie"],
    );
    const badges = {
      badgeCount: 5,
      challenges: Array.from({ length: 9 }, () => ({})),
    } as unknown as ChallengesResponse;

    render(<ProgressHighlights progress={progress} badges={badges} />);

    const strip = screen.getByRole("region", { name: "Ma progression en chiffres" });
    expect(within(strip).getByText("Leçons validées").nextSibling).toHaveTextContent("3sur 22");
    expect(within(strip).getByText("Compétences acquises").nextSibling).toHaveTextContent("2");
    expect(within(strip).getByText("Badges gagnés").nextSibling).toHaveTextContent("5sur 9");
  });

  it("sans Arène pour ce rôle, pas de badges", () => {
    render(<ProgressHighlights progress={progressOf([], [])} badges={null} />);

    expect(screen.queryByText("Badges gagnés")).toBeNull();
    expect(screen.getByText("Leçons validées").nextSibling).toHaveTextContent("0sur 0");
  });
});
