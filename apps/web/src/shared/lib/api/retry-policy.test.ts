import { describe, expect, it } from "vitest";

import { ApiError } from "./http-client";
import { retryDelay, shouldRetry } from "./retry-policy";

describe("nouvelle tentative des lectures", () => {
  it("ne réessaie jamais une erreur 4xx : la réponse serait la même", () => {
    expect(shouldRetry(0, new ApiError(404, null, null))).toBe(false);
    expect(shouldRetry(0, new ApiError(403, null, null))).toBe(false);
  });

  it("réessaie une seule fois une panne du serveur ou du réseau", () => {
    expect(shouldRetry(0, new ApiError(503, null, null))).toBe(true);
    expect(shouldRetry(0, new TypeError("Failed to fetch"))).toBe(true);
    expect(shouldRetry(1, new ApiError(503, null, null))).toBe(false);
  });

  it("réessaie trois fois un quota dépassé (429), après 1, 2 puis 3 s", () => {
    expect(shouldRetry(2, new ApiError(429, null, null))).toBe(true);
    expect(shouldRetry(3, new ApiError(429, null, null))).toBe(false);
    expect(retryDelay(0, new ApiError(429, null, null))).toBe(1000);
    expect(retryDelay(2, new ApiError(429, null, null))).toBe(3000);
    expect(retryDelay(1, new ApiError(503, null, null))).toBe(2000);
  });
});
