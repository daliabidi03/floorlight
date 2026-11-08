import { describe, expect, it } from "vitest";

import { bulkRefusals, bulkResultTitle, selectionText } from "./bulk-actions";

describe("actions groupées sur les comptes (EXT-27, ADR-044 D4)", () => {
  it("dit combien de comptes sont sélectionnés, au singulier et au pluriel", () => {
    expect(selectionText(1)).toBe("1 compte sélectionné");
    expect(selectionText(3)).toBe("3 comptes sélectionnés");
  });

  it("résume ce qui est fait, puis ce qui est refusé", () => {
    expect(bulkResultTitle("DISABLE", { doneCount: 3, refusedCount: 0 })).toBe(
      "3 comptes désactivés",
    );
    expect(bulkResultTitle("UNLOCK", { doneCount: 1, refusedCount: 2 })).toBe(
      "1 compte déverrouillé, 2 refusés",
    );
    expect(bulkResultTitle("REVOKE_SESSIONS", { doneCount: 0, refusedCount: 1 })).toBe(
      "0 compte déconnecté, 1 refusé",
    );
  });

  it("nomme chaque compte refusé avec la raison donnée par le serveur", () => {
    const names = new Map([
      ["a", "Sami"],
      ["b", "Admin (démo)"],
    ]);

    expect(
      bulkRefusals(
        {
          outcomes: [
            { userId: "a", isDone: true, code: null, message: null },
            {
              userId: "b",
              isDone: false,
              code: "CANNOT_DISABLE_SELF",
              message: "Vous ne pouvez pas désactiver votre propre compte.",
            },
            {
              userId: "c",
              isDone: false,
              code: "USER_NOT_FOUND",
              message: "Ce compte n'existe pas.",
            },
          ],
        },
        names,
      ),
    ).toEqual([
      "Admin (démo) : Vous ne pouvez pas désactiver votre propre compte.",
      "Compte inconnu : Ce compte n'existe pas.",
    ]);
  });
});
