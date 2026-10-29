import { describe, expect, it } from "vitest";

import { fakeRiskAlert } from "@/test/fake-portfolios";

import { alertHeading, alertsTakeaway, alertTimeline } from "./risk-alert";

describe("Alertes de risque (RSK-04)", () => {
  it("nomme la gravité d'une alerte ouverte, ou dit qu'elle est refermée", () => {
    expect(alertHeading(fakeRiskAlert())).toBe("Seuil de blocage dépassé");
    expect(alertHeading(fakeRiskAlert({ severity: "WARN" }))).toBe("Seuil d'avertissement dépassé");
    expect(alertHeading(fakeRiskAlert({ isOpen: false }))).toBe("Refermée");
  });

  it("dit quand et pourquoi l'alerte s'est ouverte", () => {
    expect(alertTimeline(fakeRiskAlert())).toMatch(
      /^Ouverte le 28\/10\/2026 \d\d:05 par l'évolution des cours · contrôlée le 28\/10\/2026 \d\d:20$/,
    );
    expect(
      alertTimeline(
        fakeRiskAlert({ cause: "AFTER_TRADE", isOpen: false, resolvedAt: "2026-10-28T15:00:00Z" }),
      ),
    ).toMatch(/après un ordre · refermée le 28\/10\/2026 \d\d:00$/);
  });

  it("résume ce qui compte : combien de limites dépassent, et si les achats sont bloqués", () => {
    expect(alertsTakeaway([fakeRiskAlert()])).toBe(
      "une limite est dépassée en ce moment ; un achat qui alourdirait une part au-delà de son seuil de blocage sera refusé tant qu'elle dépasse.",
    );
    expect(
      alertsTakeaway([
        fakeRiskAlert({ severity: "WARN" }),
        fakeRiskAlert({ id: "b", severity: "WARN" }),
      ]),
    ).toBe(
      "2 limites sont dépassées en ce moment ; aucune ne bloque vos ordres (seuils d'avertissement), mais votre portefeuille s'écarte de ce que vous aviez fixé.",
    );
    expect(alertsTakeaway([fakeRiskAlert({ isOpen: false })])).toBe(
      "toutes les alertes sont refermées : les limites du portefeuille sont de nouveau respectées.",
    );
  });
});
