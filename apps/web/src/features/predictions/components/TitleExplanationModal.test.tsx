import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type {
  AnalysedArticleResponse,
  TitleExplanationResponse,
} from "@/shared/lib/api/generated/ai-service";
import { type FakeHandler, stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { TitleExplanationModal } from "./TitleExplanationModal";

vi.mock("@/shared/lib/realtime/realtime-client", () => ({
  subscribeRealtime: () => () => undefined,
}));

const ARTICLE: AnalysedArticleResponse = {
  articleId: 7,
  title: "Profits fall today",
  link: "https://example.org/article",
  publisher: "Reuters",
  publishedAt: "2026-11-05T08:00:00Z",
  language: "en",
  label: "negative",
  score: -0.4,
};
const EXPLANATION: TitleExplanationResponse = {
  articleId: 7,
  title: ARTICLE.title,
  baseScore: 0.1,
  score: -0.4,
  sentence: "« fall » le tire vers le négatif.",
  words: [
    { position: 0, word: "Profits", contribution: 0.1 },
    { position: 1, word: "fall", contribution: -0.6 },
    { position: 2, word: "today", contribution: 0 },
  ],
  limeWeights: [{ position: 1, weight: -0.5 }],
  importantWords: [{ word: "fall", importance: 0.6 }],
  method: "SHAP sur les mots du titre.",
};
const ROUTE = "/api/v1/ai/sentiment/articles/7";

async function open(handlers: Record<string, FakeHandler>) {
  const user = userEvent.setup();
  const fetchSpy = stubPlatform(handlers);
  renderWithQueryClient(<TitleExplanationModal article={ARTICLE} />);
  await user.click(screen.getByRole("button", { name: /^Pourquoi ce score \?/ }));
  return { user, fetchSpy };
}

describe("Pourquoi ce score ? (XAI-00)", () => {
  it("relit l'explication déjà calculée, avec le contrôle de LIME", async () => {
    await open({
      [`GET ${ROUTE}/explanation`]: () => jsonResponse(200, { explanation: EXPLANATION }),
    });

    expect(await screen.findByText("« fall » le tire vers le négatif.")).toBeInTheDocument();
    expect(screen.getByText(/désigne la même variable principale/)).toBeInTheDocument();
  });

  it("lance le calcul à la demande quand le titre n'est pas encore expliqué", async () => {
    const { user, fetchSpy } = await open({
      [`GET ${ROUTE}/explanation`]: () => jsonResponse(200, { explanation: null }),
      [`POST ${ROUTE}/explanations`]: () =>
        jsonResponse(202, { jobId: "job-1", status: "QUEUED", progress: 0 }),
      "GET /api/v1/ai/jobs/job-1": () =>
        jsonResponse(200, { jobId: "job-1", status: "RUNNING", progress: 20, message: "Lecture" }),
    });

    await user.click(await screen.findByRole("button", { name: "Expliquer ce titre" }));

    await waitFor(() => {
      expect(fetchSpy.mock.calls.some(([url]) => url.endsWith("/explanations"))).toBe(true);
    });
  });

  it("propose de réessayer quand le service ne répond pas", async () => {
    await open({
      [`GET ${ROUTE}/explanation`]: () =>
        jsonResponse(503, { title: "Indisponible", detail: "ai-service ne répond pas." }),
    });

    expect(await screen.findByText("ai-service ne répond pas.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });
});
