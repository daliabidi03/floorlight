import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { SupervisionPage } from "./SupervisionPage";

const UP = (service: string) => ({
  status: "UP",
  service,
  version: "0.1.0",
  checks: { database: "UP" },
});

function cardOf(service: string): HTMLElement {
  return screen.getByRole("article", { name: service });
}

describe("Supervision (ADM-12)", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        switch (url) {
          case "/api/v1/health":
            return Promise.resolve(jsonResponse(200, UP("core-api")));
          case "/api/v1/market/health":
            return Promise.resolve(
              jsonResponse(503, {
                ...UP("market-engine"),
                status: "DOWN",
                checks: { database: "DOWN" },
              }),
            );
          case "/api/v1/ai/health":
            return Promise.reject(new TypeError("Failed to fetch"));
          default:
            return Promise.resolve(new Response("<html>Bad Gateway</html>", { status: 502 }));
        }
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre un service en ligne, avec sa base et sa version", async () => {
    renderWithQueryClient(<SupervisionPage />);

    const card = cardOf("core-api");
    expect(await within(card).findByText("En ligne")).toBeInTheDocument();
    expect(within(card).getByText("Base de données")).toBeInTheDocument();
    expect(within(card).getByText("0.1.0")).toBeInTheDocument();
  });

  it("distingue un service qui répond mais dont la base est en panne (503)", async () => {
    renderWithQueryClient(<SupervisionPage />);

    const card = cardOf("market-engine");
    expect(await within(card).findByText("Dépendance en panne")).toBeInTheDocument();
    expect(within(card).getByText("ne répond pas")).toBeInTheDocument();
    expect(within(card).getByText("test-503")).toBeInTheDocument();
  });

  it("montre comme injoignable un service sans réponse ou avec une réponse inattendue", async () => {
    renderWithQueryClient(<SupervisionPage />);

    expect(await within(cardOf("ai-service")).findByText("Injoignable")).toBeInTheDocument();
    expect(await within(cardOf("risk-lab")).findByText("Injoignable")).toBeInTheDocument();
  });

  it("résume en une phrase quels services sont à vérifier", async () => {
    renderWithQueryClient(<SupervisionPage />);

    expect(
      await screen.findByText(
        /1 service\(s\) sur 4 répondent ; à vérifier : market-engine, ai-service, risk-lab/,
      ),
    ).toBeInTheDocument();
  });
});
