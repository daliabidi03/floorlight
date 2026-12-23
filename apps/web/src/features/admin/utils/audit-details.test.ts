import { describe, expect, it } from "vitest";

import { auditDetailText } from "./audit-details";

function normalized(text: string): string {
  return text.replace(/[\u00a0\u202f]/g, " ");
}

describe("détails du journal d'audit", () => {
  it("écrit un changement de mode avec ses noms français", () => {
    expect(auditDetailText("mode", "SIMULATED → REAL_DELAYED")).toBe(
      "Mode des données : Simulé → Réel différé",
    );
  });

  it("traduit le sens et le type d'un ordre", () => {
    expect(auditDetailText("side", "BUY")).toBe("Sens : Achat");
    expect(auditDetailText("type", "LIMIT")).toBe("Type : À cours limité");
  });

  it("écrit les montants et les dates à la française", () => {
    expect(normalized(auditDetailText("cashAfter", "97584.25"))).toBe(
      "Liquidités après : 97 584,25",
    );
    expect(normalized(auditDetailText("commission", "0.46785000 USD"))).toBe("Frais : 0,46785 USD");
    expect(auditDetailText("occurredAt", "2026-11-04T22:23:21.686774Z")).toMatch(
      /^Survenu le : 04\/11\/2026 /,
    );
    expect(auditDetailText("isActive", "false")).toBe("Actif : non");
  });

  it("dit qu'une valeur est absente au lieu d'écrire null", () => {
    expect(auditDetailText("stopPrice", "null")).toBe("Seuil de déclenchement : aucun");
  });

  it("laisse tel quel ce qu'il ne connaît pas", () => {
    expect(auditDetailText("symbol", "KO")).toBe("Symbole : KO");
    expect(auditDetailText("champInconnu", "valeur")).toBe("champInconnu : valeur");
  });

  it("écrit en français le public et les destinataires d'une annonce, jamais un code de rôle", () => {
    expect(auditDetailText("audience", "TRADER")).toBe("Public : Les apprenants");
    expect(auditDetailText("audience", "ALL")).toBe("Public : Tous les comptes actifs");
    expect(auditDetailText("recipients", "212")).toBe("Destinataires : 212");
  });
});
