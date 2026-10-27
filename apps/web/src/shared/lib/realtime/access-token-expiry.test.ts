import { describe, expect, it } from "vitest";

import { accessTokenExpiresAt } from "./access-token-expiry";

function tokenWith(claims: object): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "ES256" })}.${encode(claims)}.signature`;
}

describe("expiration du jeton d'accès", () => {
  it("lit le champ exp (secondes) en millisecondes", () => {
    expect(accessTokenExpiresAt(tokenWith({ exp: 1_793_000_000 }))).toBe(1_793_000_000_000);
  });

  it("renvoie null pour un jeton illisible", () => {
    expect(accessTokenExpiresAt("pas-un-jeton")).toBeNull();
    expect(accessTokenExpiresAt("a.!!!.c")).toBeNull();
    expect(accessTokenExpiresAt(tokenWith({ sub: "x" }))).toBeNull();
  });
});
