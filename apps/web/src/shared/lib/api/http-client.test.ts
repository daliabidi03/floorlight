import { afterEach, describe, expect, it, vi } from "vitest";

import { jsonResponse } from "@/test/render";

import { ApiError, fetchFile, httpClient } from "./http-client";

function respondWith(response: Response) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(response),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("client HTTP du code généré", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renvoie les données, le statut et les en-têtes d'une réponse JSON", async () => {
    respondWith(jsonResponse(200, { name: "Floorlight" }));

    const result = await httpClient<{ data: { name: string }; status: number }>(
      "/api/v1/platform/info",
      {},
    );

    expect(result.data).toEqual({ name: "Floorlight" });
    expect(result.status).toBe(200);
  });

  it("demande du JSON et envoie les cookies (refresh token, Phase 2)", async () => {
    const fetchMock = respondWith(jsonResponse(200, {}));

    await httpClient("/api/v1/health", { method: "GET" });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");
    expect(init?.credentials).toBe("include");
  });

  it("envoie l'adresse de la page : les liens d'un e-mail y mènent si le serveur la permet", async () => {
    const fetchMock = respondWith(jsonResponse(200, {}));

    await httpClient("/api/v1/auth/password-reset-requests", { method: "POST" });

    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("X-Floorlight-Page-Origin")).toBe(window.location.origin);
  });

  it("lève une ApiError avec le corps et la référence pour un statut d'erreur", async () => {
    respondWith(jsonResponse(503, { status: "DOWN" }));

    const error = await httpClient("/api/v1/health", {}).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 503,
      body: { status: "DOWN" },
      correlationId: "test-503",
    });
  });

  it("refuse une réponse 200 qui n'est pas du JSON (ex. page HTML renvoyée par erreur)", async () => {
    respondWith(
      new Response("<!doctype html>", { status: 200, headers: { "Content-Type": "text/html" } }),
    );

    await expect(httpClient("/api/v1/health", {})).rejects.toBeInstanceOf(ApiError);
  });

  it("accepte une réponse vide (204)", async () => {
    respondWith(new Response(null, { status: 204 }));

    await expect(httpClient("/api/v1/orders/1", { method: "DELETE" })).resolves.toMatchObject({
      status: 204,
    });
  });
});

describe("téléchargement d'un fichier (rapport PDF)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("demande le type voulu, avec les cookies, et renvoie le fichier", async () => {
    const fetchMock = respondWith(
      new Response("%PDF-1.4", { status: 200, headers: { "Content-Type": "application/pdf" } }),
    );

    const file = await fetchFile("/api/v1/market/backtests/b1/report.pdf", "application/pdf");

    expect(await file.text()).toBe("%PDF-1.4");
    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get("Accept")).toBe("application/pdf");
    expect(init?.credentials).toBe("include");
  });

  it("lève une ApiError avec le problème du serveur (ex. backtest introuvable)", async () => {
    respondWith(jsonResponse(404, { status: 404, detail: "Backtest introuvable." }));

    const error = await fetchFile(
      "/api/v1/market/backtests/b1/report.pdf",
      "application/pdf",
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, body: { detail: "Backtest introuvable." } });
  });

  it("refuse un fichier d'un autre type (ex. page HTML renvoyée par erreur)", async () => {
    respondWith(
      new Response("<!doctype html>", { status: 200, headers: { "Content-Type": "text/html" } }),
    );

    await expect(
      fetchFile("/api/v1/market/backtests/b1/report.pdf", "application/pdf"),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
