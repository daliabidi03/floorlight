import { describe, expect, it } from "vitest";

import { emailSchema, passwordWithConfirmationSchema, safeRedirectPath } from "./schemas";

describe("adresse de retour après la connexion", () => {
  it.each([
    ["/admin/users", "/admin/users"],
    ["/markets?classe=FOREX", "/markets?classe=FOREX"],
    [null, "/dashboard"],
    ["https://site-malveillant.example", "/dashboard"],
    ["//site-malveillant.example/piege", "/dashboard"],
    ["javascript:alert(1)", "/dashboard"],
  ])("%s → %s", (candidate, expected) => {
    expect(safeRedirectPath(candidate)).toBe(expected);
  });
});

describe("règles de saisie", () => {
  it("normalise et valide l'adresse e-mail", () => {
    expect(emailSchema.parse("  yasmine@floorlight.test ")).toBe("yasmine@floorlight.test");
    expect(emailSchema.safeParse("pas-un-email").success).toBe(false);
  });

  it("exige 12 caractères et deux saisies identiques", () => {
    expect(
      passwordWithConfirmationSchema.safeParse({ password: "court", confirmation: "court" })
        .success,
    ).toBe(false);
    const mismatch = passwordWithConfirmationSchema.safeParse({
      password: "les cours montent au printemps",
      confirmation: "les cours baissent en hiver",
    });
    expect(mismatch.success).toBe(false);
    expect(mismatch.error?.issues[0]?.path).toEqual(["confirmation"]);
  });
});
