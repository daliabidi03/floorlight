import { describe, expect, it } from "vitest";

import { isDeletionConfirmed } from "./user-deletion";

describe("confirmation d'une suppression de compte (ADR-044 D1)", () => {
  const user = { email: "sami@floorlight.test", displayName: "Sami" };

  it("accepte l'adresse recopiée, sans tenir compte des majuscules ni des espaces autour", () => {
    expect(isDeletionConfirmed("  Sami@Floorlight.TEST ", user)).toBe(true);
  });

  it("refuse une autre adresse, une adresse incomplète ou le pseudonyme", () => {
    expect(isDeletionConfirmed("sami@floorlight.tes", user)).toBe(false);
    expect(isDeletionConfirmed("Sami", user)).toBe(false);
    expect(isDeletionConfirmed("", user)).toBe(false);
  });

  it("demande le pseudonyme exact quand l'adresse est déjà effacée", () => {
    const withoutEmail = { email: null, displayName: "Sami" };

    expect(isDeletionConfirmed("Sami", withoutEmail)).toBe(true);
    expect(isDeletionConfirmed("sami", withoutEmail)).toBe(false);
  });
});
