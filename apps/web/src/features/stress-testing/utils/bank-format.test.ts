import { describe, expect, it } from "vitest";

import { bankStatus, labelledBankName } from "./bank-format";

describe("ce qu'est une banque du simulateur (EXT-174, EXT-185)", () => {
  it("distingue une banque cotée, une banque hors cote publiée au CMF et un groupe de la BCT", () => {
    expect(bankStatus({ origin: "REPORTED", isListed: true, authority: "CMF" })).toBe(
      "Cotée à la Bourse de Tunis",
    );
    expect(bankStatus({ origin: "REPORTED", isListed: false, authority: "CMF" })).toBe(
      "Hors cote, états financiers publiés au CMF",
    );
    expect(bankStatus({ origin: "REPORTED", isListed: false, authority: "BCT" })).toBe(
      "Groupe publié par la BCT",
    );
  });

  it("suit le nom d'une banque fictive de son étiquette, jamais celui d'une vraie banque", () => {
    expect(
      labelledBankName({
        bankName: "Banque conventionnelle C",
        profileNote: "Banque fictive — démonstration",
      }),
    ).toBe("Banque conventionnelle C (Banque fictive — démonstration)");
    expect(labelledBankName({ bankName: "BIAT", profileNote: null })).toBe("BIAT");
  });
});
