import { describe, expect, it } from "vitest";

import { signInReasonOf } from "./sign-in-reason";

describe("pourquoi un écran demande de se connecter (ADR-029 D1)", () => {
  it("donne la raison de chaque espace réservé", () => {
    expect(signInReasonOf("/trade")).toMatch(/^Passer un ordre demande un compte/);
    expect(signInReasonOf("/portfolios/12")).toMatch(/portefeuilles virtuels/);
    expect(signInReasonOf("/strategies")).toMatch(/backtest/);
    expect(signInReasonOf("/arena")).toMatch(/concours/);
    expect(signInReasonOf("/risk-lab/stress-tests")).toMatch(/Risk Lab/);
  });

  it("le préfixe le plus long l'emporte : une fiche réservée dit pourquoi, pas « les marchés »", () => {
    expect(signInReasonOf("/markets/KO")).toBe(
      "Le cours de cet instrument vient d'un fournisseur réservé aux inscrits.",
    );
  });

  it("une page publique n'a pas de raison", () => {
    expect(signInReasonOf("/markets")).toBeNull();
    expect(signInReasonOf("/sources")).toBeNull();
    expect(signInReasonOf("/")).toBeNull();
  });
});
