import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { HomeworkResponse } from "@/shared/lib/api/generated/core-api";
import { academyHandlers } from "@/test/fake-academy";
import {
  fakeAccount,
  INSTRUCTOR_PERMISSIONS,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const HOMEWORK: HomeworkResponse = {
  id: "d1",
  title: "Le premier ordre",
  instructions: "Relisez la leçon.",
  dueAt: "2026-12-30T17:00:00Z",
  lessons: [
    { slug: "a", title: "Passer un ordre", bestScore: 4, questionCount: 5, isPassed: true },
    { slug: "b", title: "Lire un prix", bestScore: null, questionCount: null, isPassed: false },
  ],
  myGrade: { submittedCount: 1, passedCount: 1, gradeOutOf20: "8.0" },
};

describe("Devoirs corrigés seuls (EXT-244)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("l'élève voit sa note et ce qui reste à passer", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS })),
      ...academyHandlers(),
      "GET /api/v1/homework": () => jsonResponse(200, { homework: [HOMEWORK] }),
    });
    await renderAppAt("/academy");
    const mine = await screen.findByRole("region", { name: "Mes devoirs" });
    expect(mine).toHaveTextContent("Ma note : 8,0 / 20");
    expect(mine).toHaveTextContent("4 sur 5, réussi");
    expect(mine).toHaveTextContent("quiz à passer");
    expect(within(mine).getByRole("link", { name: "Lire un prix" })).toHaveAttribute(
      "href",
      "/academy/lessons/b",
    );
  });

  it("le formateur lit les notes de la classe : non rendu n'est pas un zéro", async () => {
    const user = userEvent.setup();
    stubPlatform({
      ...sessionHandlers(
        fakeAccount({ roles: ["INSTRUCTOR"], permissions: INSTRUCTOR_PERMISSIONS }),
      ),
      ...academyHandlers(),
      "GET /api/v1/homework": () => jsonResponse(200, { homework: [HOMEWORK] }),
      "GET /api/v1/homework/d1/results": () =>
        jsonResponse(200, {
          results: [
            { userId: "u1", displayName: "Amira", grade: HOMEWORK.myGrade },
            {
              userId: "u2",
              displayName: "Bilel",
              grade: { submittedCount: 0, passedCount: 0, gradeOutOf20: null },
            },
          ],
        }),
    });
    await renderAppAt("/academy/learners");
    const section = await screen.findByRole("region", { name: "Devoirs" });
    await user.click(await within(section).findByText(/Le premier ordre/));
    const table = await within(section).findByRole("table");
    expect(within(table).getByRole("row", { name: /Amira/ })).toHaveTextContent("8,0 / 20");
    expect(within(table).getByRole("row", { name: /Bilel/ })).toHaveTextContent("non rendu");
  });
});
